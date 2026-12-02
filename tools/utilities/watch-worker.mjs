import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, watch } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Generated outputs cannot trigger compiler restarts (including recovery).
 * The obsolete Sass projection is excluded while generation removes it. */
export function isGeneratedUtilityProjection(file) {
    return /(?:^|[\\/])(?:du\.g\.(?:module\.)?css|dp[cu]\.g\.(?:module\.)?css|ComponentStyles\.generated\.ts|Preset\.generated\.module\.css|Preset\.generated\.ts|_preset-generated\.scss|_utilities\.scss|_field-sizes\.scss)$/.test(String(file));
}

/** One utilities owner, with a fresh module graph after compiler edits. */
export async function watchUtilities(root, options, { WorkerType = Worker, workerURL = new URL('./watch-worker.mjs', import.meta.url) } = {}) {
    let closed = false;
    let current;
    let pending = Promise.resolve();
    const recoveryWatchers = [];
    const stopRecovery = () => recoveryWatchers.splice(0).forEach(watcher => watcher.close());
    // Failed workers cannot watch their own repair. Keep this event-based
    // fallback in the parent, only while a replacement is unavailable.
    const recover = () => {
        if (closed || recoveryWatchers.length) return;
        for (const directory of new Set([root, fileURLToPath(new URL('../../', import.meta.url))])) {
            if (!existsSync(directory)) continue;
            recoveryWatchers.push(watch(directory, { recursive: true }, (_event, file) => {
                if (!file || !/\.(?:[cm]?[jt]s|tsx|json|scss|css)$/.test(String(file))) return;
                const relative = String(file);
                if (/(^|[\\/])(?:node_modules|\.git|\.next[^\\/]*|dist|\.verification)([\\/]|$)/.test(relative) ||
                    isGeneratedUtilityProjection(relative) || /generated\.(?:ts|scss)$/.test(relative)) return;
                stopRecovery();
                restart();
            }));
        }
    };
    const start = () => new Promise((resolve, reject) => {
        const worker = new WorkerType(workerURL, { workerData: { frontendUtilities: true, root, options }, execArgv: [] });
        current = worker;
        let ready = false;
        worker.on('message', message => {
            if (message === 'ready') { ready = true; stopRecovery(); resolve(); }
            if (message === 'restart' && !closed && current === worker) restart();
        });
        worker.on('error', error => {
            if (!ready) reject(error);
            else if (!closed) console.error(error);
        });
        worker.on('exit', code => {
            if (!ready) reject(new Error(`Frontend utilities worker exited before ready (${code})`));
            else if (!closed && current === worker) {
                console.error(`Frontend utilities worker exited (${code})`);
                recover();
            }
        });
    });
    const restart = () => {
        pending = pending.then(async () => {
            if (closed) return;
            const previous = current;
            current = undefined;
            await previous?.terminate();
            if (!closed) await start();
        }).catch(error => {
            if (!closed) { console.error(error); recover(); }
        });
        return pending;
    };
    const close = () => {
        closed = true;
        stopRecovery();
        const previous = current;
        current = undefined;
        return Promise.all([previous?.terminate(), pending]);
    };
    try { await start(); }
    catch (error) { await close(); throw error; }
    return { close, restart };
}

if (!isMainThread && workerData?.frontendUtilities === true) {
    const { registerFrontendSources } = await import('../registration.mjs');
    await registerFrontendSources();
    const { createUtilities, OWN_SOURCES } = await import('./generate.ts');
    let restarting = false;
    const restart = () => {
        if (restarting) return;
        restarting = true;
        parentPort.postMessage('restart');
    };
    // SCSS/CSS are also included in the compiler implementation digest.
    // Generated projections are outputs, never restart inputs.
    for (const directory of OWN_SOURCES) watch(directory, { recursive: true }, (_event, file) => {
        if (file && /\.(scss|css|json)$/.test(String(file)) && !isGeneratedUtilityProjection(file)) restart();
    });
    createUtilities(workerData.root, workerData.options).watch(restart);
    parentPort.postMessage('ready');
}
