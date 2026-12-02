import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { prepareFrontend, frontendGeneratedDirectory, frontendGeneratedAliases, frontendTypeScriptPaths } from '../../../tools/module.mjs';
import { registerFrontendSources } from '../../../tools/registration.mjs';

await registerFrontendSources();
const { starterFrontend } = await import('../../../tools/visual/starter.ts');

function readRuntime(root) {
    return new Promise((resolve, reject) => {
        const source = `
            import { parentPort, workerData } from 'node:worker_threads';
            const { registerFrontendRuntime } = await import(workerData.generated);
            const { registerFrontendSources } = await import(workerData.registration);
            await registerFrontendSources();
            registerFrontendRuntime(workerData.root);
            const { FRONTEND_THEME } = await import('#frontend-generated/theme.generated');
            parentPort.postMessage(FRONTEND_THEME);
        `;
        const worker = new Worker(new URL(`data:text/javascript,${encodeURIComponent(source)}`), { workerData: { root,
            generated: new URL('../../../tools/generated.mjs', import.meta.url).href,
            registration: new URL('../../../tools/registration.mjs', import.meta.url).href }, execArgv: [] });
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.once('exit', code => { if (code) reject(new Error(`runtime worker exited ${code}`)); });
    });
}

test('one shared library prepares two independent application projections and runtime graphs', async t => {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-roots-'));
    t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
    const roots = ['cms', 'site'].map(name => path.join(temporary, name));
    const settings = roots.map((root, index) => {
        fs.mkdirSync(path.join(root, 'src'), { recursive: true });
        fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}');
        fs.writeFileSync(path.join(root, 'src/view.tsx'), 'export const View = () => <div style={{padding: "var(--s-36)"}} />;');
        const config = structuredClone(starterFrontend);
        config.responsive.desktop.designWidth = index === 0 ? 1440 : 1920;
        config.responsive.desktop.scaleLimit = 1920;
        config.colors.brand = index === 0 ? '#123456' : '#654321';
        return config;
    });
    await Promise.all(roots.map((root, index) => prepareFrontend({ root, settings: settings[index] })));
    const original = fs.readFileSync(path.join(frontendGeneratedDirectory(roots[0]), 'theme.css'), 'utf8');
    assert.match(original, /--brand: #123456/);
    assert.match(original, /--s-36:/);
    assert.match(fs.readFileSync(path.join(frontendGeneratedDirectory(roots[1]), 'theme.css'), 'utf8'), /--brand: #654321/);
    for (const root of roots) {
        const output = frontendGeneratedDirectory(root);
        assert.ok(fs.existsSync(path.join(output, 'utilities-receipt.json')));
        assert.equal(frontendGeneratedAliases(root)['#frontend-generated/theme.generated'], path.join(output, 'theme.generated.ts'));
        assert.deepEqual(frontendTypeScriptPaths(root)['#frontend-generated/*'], [path.join(output, '*').replaceAll('\\', '/')]);
        assert.match(fs.readFileSync(path.join(output, 'motion-config.ts'), 'utf8'), /@delba\/frontend\/generated-types/);
        assert.match(fs.readFileSync(path.join(output, 'Preset/Preset.generated.ts'), 'utf8'), /@delba\/frontend\/generated-types/);
    }
    await prepareFrontend({ root: roots[1], settings: settings[1] });
    assert.equal(fs.readFileSync(path.join(frontendGeneratedDirectory(roots[0]), 'theme.css'), 'utf8'), original);
    const runtime = await Promise.all(roots.map(readRuntime));
    assert.equal(runtime[0].responsive.desktop.designWidth, 1440);
    assert.equal(runtime[1].responsive.desktop.designWidth, 1920);
});
