import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { motionTokenDuplicates, readContract } from '../../../tools/check-tokens.mjs';

test('motion timing definitions belong to config; references and comments remain valid', () => {
  const generated = ':root { --t-d-fast: 0.24s; --t-d-slow: 0.7s; }';
  assert.deepEqual(motionTokenDuplicates(':root { --t-d-fast: 0.1s; --t-d-fast: 0.2s; }', generated), ['--t-d-fast']);
  assert.deepEqual(motionTokenDuplicates('/* --t-d-slow: 1s */ :root { --t-fast: all var(--t-d-fast); --brand: red; }', generated), []);
  assert.deepEqual(motionTokenDuplicates(':root { --t-d-fast: 0.1s; }', '// no config'), []);
});

test('generated motion scale and easing roles are kit-owned, while colors remain a theme contract', () => {
  const contract = readContract();
  assert.equal(contract.tokens.has('--t-d-slow'), false);
  assert.equal(contract.tokens.has('--t-t-f-back'), false);
  assert.ok(contract.tokens.has('--primary'));
  assert.equal([...contract.tokens.keys()].some(name => /^--ui_pm2_[fr]/.test(name)), false);
  // Scrollbar config may refer to a consumer-only color, just like generated skins.
  assert.equal(contract.tokens.has('--scrollbar-thumb'), false);
  assert.equal([...contract.attributes.keys()].some((name) => name.startsWith('data-hide-')), false);
});

test('consumer-generated styles and legacy projections do not define the library contract', (t) => {
  const root = mkdtempSync(path.join(tmpdir(), 'frontend-token-source-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const source = path.join(root, 'src', 'core', 'Preset');
  const output = path.join(root, '.delba', 'frontend');
  mkdirSync(source, { recursive: true });
  mkdirSync(output, { recursive: true });
  writeFileSync(path.join(source, 'Authored.scss'), '.title { color: var(--theme-input); }');
  writeFileSync(path.join(source, 'Preset.generated.ts'), 'export const color = "var(--legacy-project-color)";');
  writeFileSync(path.join(source, '_preset-generated.scss'), '.title { color: var(--legacy-project-skin); }');
  writeFileSync(path.join(output, 'ComponentStyles.generated.ts'), 'export const color = "var(--generated-project-color)";');

  assert.deepEqual([...readContract(root).tokens.keys()], ['--theme-input']);
});
