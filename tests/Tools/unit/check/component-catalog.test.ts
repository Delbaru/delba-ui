import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkComponentCatalog, publicComponents } from '../../../../tools/check/component-catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
test('every public React component, including dedicated package entries, has a catalog row', () => {
  assert.deepEqual(checkComponentCatalog(root), []);
});

test('component inventory includes compound roots, subpath-only exports and DOM-free public providers', () => {
  const components = publicComponents(root);
  assert.deepEqual(components.find((item: { name: string }) => item.name === 'NativeCarousel')?.entries, ['./carousel']);
  const accordion = components.find((item: { name: string }) => item.name === 'Accordion');
  assert.deepEqual(accordion?.entries, ['.']);
  assert.equal(path.basename(accordion?.source ?? ''), 'Accordion.tsx');
  for (const name of ['ModalProvider', 'CarouselProgress', 'CarouselTimer', 'ScrollbarActivity']) {
    assert.ok(components.some((item: { name: string }) => item.name === name), name);
  }
  assert.ok(!components.some((item: { name: string }) => item.name === 'Props' || item.name === 'Transition'));
});

test('catalog diagnostics identify missing public component rows', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-catalog-'));
  const write = (file: string, text: string) => {
    const target = path.join(temporary, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  try {
    write('package.json', JSON.stringify({ exports: { '.': './src/index.ts', './special': './src/special/index.ts' } }));
    write('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2020', moduleResolution: 'Bundler', module: 'ESNext', jsx: 'preserve' }, include: ['src'] }));
    write('src/index.ts', `export { Panel, Compound } from './compound'; export type { Props } from './Panel'; export { Utility } from './utility';`);
    write('src/compound/index.ts', `import { Panel } from '../Panel'; export { Panel }; export const Compound = Object.assign(Panel, { Item: Panel });`);
    write('src/Panel.tsx', `export interface Props { title: string }; export function Panel() { return <div />; }`);
    write('src/utility.ts', 'export function Utility() { return 2; }');
    write('src/special/index.ts', `export { Panel } from '../Panel'; export { Special } from './Special';`);
    write('src/special/Special.tsx', 'export function Special() { return null; }');
    const catalog = '| Name | Purpose |\n| --- | --- |\n| Panel | Layout |\n';
    write('docs/components.md', catalog);
    assert.deepEqual(publicComponents(temporary).map((item: { name: string; entries: string[] }) => ({ name: item.name, entries: item.entries })), [
      { name: 'Compound', entries: ['.'] }, { name: 'Panel', entries: ['.', './special'] }, { name: 'Special', entries: ['./special'] },
    ]);
    assert.deepEqual(checkComponentCatalog(temporary), [
      'Compound: нет строки в docs/components.md (exports: .).',
      'Special: нет строки в docs/components.md (exports: ./special).',
    ]);
    write('docs/components.md', `${catalog}| Compound | Component family |\n| Special | Dedicated component |\n`);
    assert.deepEqual(checkComponentCatalog(temporary), []);
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
});
