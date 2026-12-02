import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { watchUtilities, isGeneratedUtilityProjection } from '../../../../tools/utilities/watch-worker.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));

function workers({ fail = false } = {}) {
    const instances = [];
    class FakeWorker extends EventEmitter {
        constructor(url, options) {
            super();
            this.options = options;
            this.terminated = false;
            instances.push(this);
            queueMicrotask(() => this.emit(fail ? 'error' : 'message', fail ? new Error('invalid compiler') : 'ready'));
        }
        terminate() {
            this.terminated = true;
            return new Promise(resolve => { this.finishTermination = resolve; });
        }
    }
    return { instances, WorkerType: FakeWorker };
}

test('compiler restart waits for the previous owner, then creates a fresh worker with the same explicit inputs', async () => {
    const factory = workers();
    const options = { scan: ['src'], seeds: { gap: [4] } };
    const owner = await watchUtilities('/project', options, factory);
    const first = factory.instances[0];
    first.emit('message', 'restart');
    await tick();
    assert.equal(first.terminated, true);
    assert.equal(factory.instances.length, 1);
    first.finishTermination();
    await tick();
    assert.equal(factory.instances.length, 2);
    assert.deepEqual(factory.instances[1].options.workerData, { frontendUtilities: true, root: '/project', options });
    first.emit('message', 'restart');
    await tick();
    assert.equal(factory.instances.length, 2, 'a retired worker cannot restart the owner');
    const closing = owner.close();
    factory.instances[1].finishTermination();
    await closing;
});

test('closing during restart terminates the current owner without starting another worker', async () => {
    const factory = workers();
    const owner = await watchUtilities('/project', {}, factory);
    const restarting = owner.restart();
    await tick();
    owner.close();
    factory.instances[0].finishTermination();
    await restarting;
    assert.equal(factory.instances.length, 1);
});

test('failed initialization rejects only after terminating the worker', async () => {
    const factory = workers({ fail: true });
    const starting = watchUtilities('/project', {}, factory);
    const rejected = assert.rejects(starting, /invalid compiler/);
    await tick();
    assert.equal(factory.instances[0].terminated, true);
    factory.instances[0].finishTermination();
    await rejected;
});

test('a real replacement worker reloads changed compiler dependencies instead of reusing the ES module cache', { timeout: 5000 }, async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-watch-worker-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const compiler = path.join(directory, 'compiler.mjs');
    const entry = path.join(directory, 'worker.mjs');
    fs.writeFileSync(compiler, 'export const version = 1;');
    fs.writeFileSync(entry, `import { parentPort } from 'node:worker_threads';
import { version } from './compiler.mjs';
parentPort.postMessage({ version });
parentPort.postMessage('ready');
parentPort.on('message', () => parentPort.postMessage('restart'));
`);
    const instances = [];
    const versions = [];
    let changed;
    const reloaded = new Promise(resolve => { changed = resolve; });
    class CaptureWorker extends Worker {
        constructor(...args) {
            super(...args);
            instances.push(this);
            this.on('message', message => {
                if (message.version) {
                    versions.push(message.version);
                    if (message.version === 2) changed();
                }
            });
        }
    }
    const owner = await watchUtilities('/project', {}, { WorkerType: CaptureWorker, workerURL: pathToFileURL(entry) });
    t.after(() => owner.close());
    fs.writeFileSync(compiler, 'export const version = 2;');
    instances[0].postMessage('restart');
    await reloaded;
    assert.deepEqual(versions, [1, 2]);
    await owner.close();
});

test('a failed replacement recovers automatically on an input repair without overlapping owners', { timeout: 5000 }, async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-watch-repair-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    t.mock.method(console, 'error', () => {});
    const compiler = path.join(directory, 'compiler.mjs');
    const entry = path.join(directory, 'worker.mjs');
    fs.writeFileSync(compiler, 'export const version = 1;');
    fs.writeFileSync(entry, `import { parentPort } from 'node:worker_threads';
import { version } from './compiler.mjs';
parentPort.postMessage({ version });
parentPort.postMessage('ready');
parentPort.on('message', () => {});
`);
    const instances = [];
    const versions = [];
    let repaired;
    const recovered = new Promise(resolve => { repaired = resolve; });
    class CaptureWorker extends Worker {
        constructor(...args) {
            assert.ok(instances.every(worker => worker.finished), 'previous worker has exited');
            super(...args);
            instances.push(this);
            this.on('exit', () => { this.finished = true; });
            this.on('message', message => {
                if (message.version) versions.push(message.version);
                if (message.version === 2) repaired();
            });
        }
    }
    const owner = await watchUtilities(directory, {}, { WorkerType: CaptureWorker, workerURL: pathToFileURL(entry) });
    t.after(() => owner.close());
    fs.writeFileSync(compiler, 'export const version = ;');
    await owner.restart();
    assert.equal(instances.length, 2, 'failure does not start a retry loop');
    fs.writeFileSync(compiler, 'export const version = 2;');
    await recovered;
    assert.deepEqual(versions, [1, 2]);
    assert.equal(instances.length, 3);
    await owner.close();
});


test('both worker and recovery exclude direct CSS projection and obsolete generated Sass', () => {
    for (const file of ['Preset.generated.ts', 'du.g.module.css', 'dpc.g.module.css', 'du.g.css', 'dpu.g.css', 'dpc.g.css', 'ComponentStyles.generated.ts', 'Preset.generated.module.css', '_preset-generated.scss', '_utilities.scss', '_field-sizes.scss']) {
        assert.equal(isGeneratedUtilityProjection(file), true);
        assert.equal(isGeneratedUtilityProjection('src/core/Preset/' + file), true);
        assert.equal(isGeneratedUtilityProjection('src\\core\\Preset\\' + file), true);
    }
    for (const file of ['Preset.ts', 'preset-css.ts', 'Preset.module.css', 'config.json', 'theme.scss']) {
        assert.equal(isGeneratedUtilityProjection(file), false);
    }
});


test('actual Next TypeScript config can import the parent watcher without loading the ESM worker entry', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-next-config-worker-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const nextConfigPath = path.join(directory, 'next.config.ts');
    const parentEntry = fileURLToPath(new URL('../../../../tools/utilities/watch-worker.mjs', import.meta.url));
    fs.writeFileSync(nextConfigPath, `import { watchUtilities } from ${JSON.stringify(parentEntry)};
export default { env: { workerOwner: typeof watchUtilities } };
`);
    const { transpileConfig } = createRequire(import.meta.url)('next/dist/build/next-config-ts/transpile-config.js');
    const previous = process.env.__NEXT_NODE_NATIVE_TS_LOADER_ENABLED;
    process.env.__NEXT_NODE_NATIVE_TS_LOADER_ENABLED = 'false';
    try {
        const loaded = await transpileConfig({ nextConfigPath, dir: directory });
        assert.equal((loaded.default ?? loaded).env.workerOwner, 'function');
    } finally {
        if (previous === undefined) delete process.env.__NEXT_NODE_NATIVE_TS_LOADER_ENABLED;
        else process.env.__NEXT_NODE_NATIVE_TS_LOADER_ENABLED = previous;
    }
});
