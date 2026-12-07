import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createSourceResolver, readGenerationReceipt, readPathAliases, readSource, walk, watchPathAliases, writeGenerationReceipt } from '../../../../tools/utilities/generate';

function put(file: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'export {};\n', 'utf8');
}

test('кит git-зависимостью в node_modules сканируется, node_modules внутри скана — нет', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-walk-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const kit = path.join(project, 'node_modules', '@delba', 'ui');
  const own = path.join(kit, 'src', 'components', 'Flex', 'Flex.tsx');
  put(own);
  put(path.join(kit, 'node_modules', 'dep', 'index.ts'));
  put(path.join(kit, 'src', 'core', 'box.d.ts'));
  put(path.join(kit, 'src', 'core', 'box.test.ts'));

  assert.deepEqual(walk(kit), [own]);
});

test('папка проекта: node_modules и .next пропускаются', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-walk-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const page = path.join(project, 'src', 'page.tsx');
  put(page);
  put(path.join(project, 'src', 'node_modules', 'x', 'a.tsx'));
  put(path.join(project, 'src', '.next', 'b.ts'));

  assert.deepEqual(walk(path.join(project, 'src')), [page]);
});

test('disappearing source between walk and read is skipped and evicted from cache', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-source-race-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const sourceFile = path.join(project, 'src', 'component.tsx');
  put(sourceFile);
  const [stalePath] = walk(path.join(project, 'src'));
  const cache = new Map([[stalePath, { mtime: 1, text: 'stale source' }]]);
  fs.unlinkSync(sourceFile);

  assert.equal(readSource(stalePath, cache), null);
  assert.equal(cache.has(stalePath), false);
});

test('source read failures other than ENOENT still propagate', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-source-error-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const cache = new Map<string, { mtime: number; text: string }>();

  assert.throws(
    () => readSource(project, cache),
    (error: NodeJS.ErrnoException) => error.code === 'EISDIR',
  );
});

test('path aliases follow inherited config origins and project overrides, and track watch inputs', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-paths-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const configDir = path.join(project, 'config');
  fs.mkdirSync(configDir);
  const inherited = path.join(configDir, 'base.json');
  fs.writeFileSync(inherited, JSON.stringify({ compilerOptions: { baseUrl: '..', paths: { '@shared/*': ['shared/*'] } } }));
  fs.writeFileSync(path.join(project, 'tsconfig.json'), JSON.stringify({ extends: './config/base.json', files: [] }));
  const first = readPathAliases(project);
  assert.deepEqual(first.paths['@shared/*'], [path.join(project, 'shared/*')]);
  assert.ok(first.files.has(inherited));
  fs.writeFileSync(path.join(project, 'tsconfig.json'), JSON.stringify({ extends: './config/base.json', compilerOptions: { paths: { '@local/*': ['local/*'] } }, files: [] }));
  const second = readPathAliases(project);
  assert.equal(second.paths['@shared/*'], undefined);
  assert.deepEqual(second.paths['@local/*'], [path.join(project, 'local/*')]);
});

test('inherited paths without baseUrl resolve relative to their declaring config', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-paths-origin-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, 'config'));
  fs.writeFileSync(path.join(project, 'config/base.json'), JSON.stringify({ compilerOptions: { paths: { '@theme/*': ['theme/*'] } } }));
  fs.writeFileSync(path.join(project, 'tsconfig.json'), JSON.stringify({ extends: './config/base.json', files: [] }));
  assert.deepEqual(readPathAliases(project).paths['@theme/*'], [path.join(project, 'config/theme/*')]);
});

test('watch invalidates the resolver when an inherited JSON config changes', async (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-paths-watch-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const inherited = path.join(project, 'base.json');
  fs.writeFileSync(inherited, JSON.stringify({ compilerOptions: { paths: { '@theme/*': ['before/*'] } } }));
  fs.writeFileSync(path.join(project, 'tsconfig.json'), JSON.stringify({ extends: './base.json', files: [] }));
  const config = readPathAliases(project);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Inherited config change was not observed')), 3000);
    const close = watchPathAliases(config.files, () => { clearTimeout(timer); resolve(); });
    t.after(() => { clearTimeout(timer); close(); });
    fs.writeFileSync(inherited, JSON.stringify({ compilerOptions: { paths: { '@theme/*': ['after/*'] } } }));
  });
  assert.deepEqual(readPathAliases(project).paths['@theme/*'], [path.join(project, 'after/*')]);
});


test('private package imports resolve in the owning package without host aliases', (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-package-imports-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const kit = path.join(project, 'kit');
  const source = path.join(kit, 'src/components/Accordion/Accordion.tsx');
  const barrel = path.join(kit, 'src/components/index.ts');
  const feature = path.join(kit, 'src/core/Disclosure/index.ts');
  put(source);
  put(barrel);
  put(feature);
  fs.writeFileSync(path.join(kit, 'package.json'), JSON.stringify({
    type: 'module',
    imports: {
      '#components': './src/components/index.ts',
      '#core/*': './src/core/*/index.ts',
    },
  }));
  const resolve = createSourceResolver({}, new Set([source, barrel, feature]));
  assert.equal(resolve(source, '#components'), barrel);
  assert.equal(resolve(source, '#core/Disclosure'), feature);
  assert.equal(resolve(path.join(project, 'app.tsx'), '#components'), undefined);
});

test('public package exports resolve across a consumer barrel within the scanned source set', t => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-package-exports-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const consumer = path.join(project, 'src/shared/ui.ts');
  const kit = path.join(project, 'node_modules/@fixture/frontend');
  const source = path.join(kit, 'src/index.ts');
  const client = path.join(kit, 'src/client.ts');
  put(consumer); put(source); put(client);
  fs.writeFileSync(path.join(kit, 'package.json'), JSON.stringify({
    name: '@fixture/frontend', type: 'module', exports: { '.': './src/index.ts', './client': './src/client.ts' },
  }));
  const resolve = createSourceResolver({}, new Set([consumer, source]));
  assert.equal(resolve(consumer, '@fixture/frontend'), source);
  assert.equal(resolve(consumer, '@fixture/frontend/client'), undefined, 'outside the scan stays opaque');
});

test('generation receipt refuses changed inputs, changed or absent outputs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-receipt-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const files = [path.join(root, 'a.ts'), path.join(root, 'b.scss')];
  for (const file of files) put(file);
  const receipt = path.join(root, 'private', 'receipt.json');
  assert.equal(readGenerationReceipt(receipt, 'v1', files), false);
  writeGenerationReceipt(receipt, 'v1', files);
  assert.equal(readGenerationReceipt(receipt, 'v1', files), true);
  assert.equal(readGenerationReceipt(receipt, 'v2', files), false);
  fs.appendFileSync(files[0]!, 'changed');
  assert.equal(readGenerationReceipt(receipt, 'v1', files), false);
  writeGenerationReceipt(receipt, 'v1', files);
  fs.unlinkSync(files[1]!);
  assert.equal(readGenerationReceipt(receipt, 'v1', files), false);
});

test('a stylesheet dependency outside the scan notifies its owner when its cascade certificate changes', async t => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-style-proof-watch-'));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  const file = path.join(project, 'theme.scss');
  fs.writeFileSync(file, '.theme { color: red; }');
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Stylesheet certificate change was not observed')), 3000);
    const close = watchPathAliases(new Set([file]), () => { clearTimeout(timer); resolve(); });
    t.after(() => { clearTimeout(timer); close(); });
    fs.writeFileSync(file, '@layer ui.utilities { .theme.theme { color: blue; } }');
  });
});

test('the nine-output receipt covers shared typography, separate leaves, proof modules and the bridge', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-component-receipt-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const files = ['_utilities.scss', '_field-sizes.scss', 'du.g.css', 'dpu.g.css', 'dpc.g.css', 'du.g.module.css', 'dpc.g.module.css', 'Preset.generated.ts', 'ComponentStyles.generated.ts']
    .map(name => path.join(root, name));
  for (const file of files) put(file);
  const receipt = path.join(root, 'receipt.json');
  writeGenerationReceipt(receipt, 'canonical', files);
  assert.equal(readGenerationReceipt(receipt, 'surface', files), false);
  assert.equal(readGenerationReceipt(receipt, 'canonical', files), true);
  fs.appendFileSync(files[8]!, 'changed-bridge');
  assert.equal(readGenerationReceipt(receipt, 'canonical', files), false);
  writeGenerationReceipt(receipt, 'canonical', files);
  fs.unlinkSync(files[3]!);
  assert.equal(readGenerationReceipt(receipt, 'canonical', files), false);
});
