import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { frontendGeneratedDirectory, frontendGeneratedAliases, registerFrontendRuntime } from '../../../tools/generated.mjs';

test('generated bindings reject relative roots and never substitute package projections', () => {
    assert.throws(() => frontendGeneratedDirectory('relative-root'), /absolute/);
    const root = path.resolve('configured-app');
    const outputs = Object.values(frontendGeneratedAliases(root));
    assert.ok(outputs.every(file => file.startsWith(frontendGeneratedDirectory(root) + path.sep)));
    assert.ok(outputs.some(file => file.endsWith('Preset' + path.sep + 'du.g.module.css')));
});

test('runtime root cannot change after binding, including after hook cleanup', () => {
    // The test runner's preload may already bind the explicit library fixture root.
    const existing = globalThis[Symbol.for('@delba/frontend/generated-root')];
    const root = existing ? path.resolve(existing.directory, '../..') : path.resolve('configured-app');
    const dispose = registerFrontendRuntime(root);
    assert.equal(registerFrontendRuntime(root), dispose);
    assert.throws(() => registerFrontendRuntime(path.join(root, 'another-app')), /another root/);
    dispose();
    assert.throws(() => registerFrontendRuntime(path.join(root, 'another-app')), /another root/);
    registerFrontendRuntime(root);
});
