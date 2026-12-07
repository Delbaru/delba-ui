// Dedicated ESM worker entry. Never import this file into Next's config graph.
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { watch } from 'node:fs';
import { isGeneratedUtilityProjection } from './watch-worker.mjs';

if (!isMainThread && workerData?.frontendUtilities === true) {
    const { registerFrontendRuntime } = await import('../generated.mjs');
    const { registerFrontendSources } = await import('../registration.mjs');
    await registerFrontendSources();
    registerFrontendRuntime(workerData.root);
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
