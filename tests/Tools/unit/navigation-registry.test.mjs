import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { registerFrontendSources } from '../../../tools/registration.mjs';

await registerFrontendSources();
const { generateNavigationRegistry } = await import('../../../tools/navigation.ts');

test('a nonempty consumer registry augments the public owner with strict declaration checking', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-navigation-types-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const generated = path.join(root, '.delba/frontend/Navigation/Registry.generated.d.ts');
    const declaration = {
        id: 'catalog',
        initial: { entryId: null, tab: 'live' },
        url: ['entryId', 'tab'],
        fields: { tab: { kind: 'enum', values: ['live', 'history'] } },
    };
    generateNavigationRegistry([declaration], generated);
    const consumer = path.join(root, 'consumer.ts');
    fs.writeFileSync(consumer, `
        import { frontend } from '@delba/frontend/navigation';
        type State = frontend.navigation.Registered<'catalog'>;
        const state: State = { entryId: null, tab: 'history' };
        const id: frontend.navigation.Id = 'catalog';
        // @ts-expect-error Generated enum remains closed.
        const invalid: State = { entryId: null, tab: 'other' };
        // @ts-expect-error Unregistered workspaces are rejected.
        type Unknown = frontend.navigation.Registered<'unregistered'>;
        export { state, id };
    `);
    const library = fileURLToPath(new URL('../../../', import.meta.url));
    const options = {
        strict: true,
        skipLibCheck: false,
        noEmit: true,
        types: [],
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        paths: {
            '@delba/frontend/navigation': [path.join(library, 'src/navigation.ts')],
            '#frontend-generated/*': [path.join(root, '.delba/frontend/*')],
        },
    };
    const program = ts.createProgram([consumer], options);
    const diagnostics = ts.getPreEmitDiagnostics(program);
    assert.deepEqual(diagnostics.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')), []);
    generateNavigationRegistry([], generated);
    assert.doesNotMatch(fs.readFileSync(generated, 'utf8'), /"catalog"/);
});

test('owner compilation ignores an obsolete source registry and admits its current imported projection', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-navigation-stale-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const config = JSON.parse(fs.readFileSync(new URL('../../../tsconfig.json', import.meta.url), 'utf8'));
    config.compilerOptions.types = [];
    config.compilerOptions.skipLibCheck = false;
    const put = (relative, text) => {
        const file = path.join(root, relative);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
        return file;
    };
    const obsolete = put('src/core/Navigation/Registry.generated.d.ts', 'invalid obsolete declaration !');
    const current = put('.delba/frontend/Navigation/Registry.generated.d.ts', 'export interface CurrentRegistry {}');
    put('src/index.ts', "import type {} from '#frontend-generated/Navigation/Registry.generated'; export {};");
    const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const normalize = value => value.replaceAll('\\', '/');
    const admitted = new Set(program.getSourceFiles().map(file => normalize(file.fileName)));
    assert.ok(admitted.has(normalize(current)));
    assert.ok(!admitted.has(normalize(obsolete)));
    assert.deepEqual(ts.getPreEmitDiagnostics(program), []);
});
