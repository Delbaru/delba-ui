import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readDesignContract, reviewSource } from '../../../../tools/check/source-review.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-review-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = 'src/shared/ui/DExample/DExample.tsx';
  const write = value => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), value); };
  return { root, file, write };
}
test('scoped gate returns byte-bound findings using existing JSX and D-authoring checks', t => {
  const { root, file, write } = fixture(t);
  write('export function DExample() {\n    const presets = makePresets();\n    return <Flex w={32} h={32} />;\n}\n');
  const bad = reviewSource(root, [file]);
  assert.equal(bad.ok, false);
  assert.ok(bad.findings.some(x => x.rule === 'DX-N03/jsx-format'));
  assert.ok(bad.findings.some(x => x.rule === 'DX-U02/d-authoring'));
  assert.match(bad.checked[0].sha256, /^[a-f0-9]{64}$/);
  write('export function DExample() {\n    return (\n        <Flex\n            w={32}\n            h={32}\n        />\n    );\n}\n');
  const good = reviewSource(root, [file]);
  assert.equal(good.ok, true);
  assert.notEqual(good.checked[0].sha256, bad.checked[0].sha256);
});
test('rejects empty scope, traversal, missing files and syntax errors instead of false pass', t => {
  const { root, file, write } = fixture(t);
  assert.throws(() => reviewSource(root, []));
  assert.throws(() => reviewSource(root, ['src/../outside.tsx']));
  assert.throws(() => reviewSource(root, [file]));
  write('export function Broken( {');
  assert.ok(reviewSource(root, [file]).findings.some(x => x.rule === 'typescript-syntax'));
});
test('CLI uses exit 1 for findings, 2 for invalid scope, and never modifies source', t => {
  const { root, file, write } = fixture(t);
  const source = 'export function DExample() { return <Flex w={32} h={32} />; }\n';
  write(source);
  const cli = fileURLToPath(new URL('../../../../tools/check/source-review.mjs', import.meta.url));
  const bad = spawnSync(process.execPath, [cli, '--root', root, '--', file], { encoding: 'utf8' });
  assert.equal(bad.status, 1, bad.stderr);
  assert.equal(JSON.parse(bad.stdout).ok, false);
  assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), source);
  assert.equal(spawnSync(process.execPath, [cli, '--root', root, '--'], { encoding: 'utf8' }).status, 2);
});

test('public design contract projects the owning catalogue, states and spacing without a host configuration', async () => {
  const contract = await readDesignContract();
  const { PRESET_STATE_SELECTORS } = await import('../../../../src/core/Preset/PresetStates.ts');
  const { SPACING_STEP_RPX, isSpacingValue, collectSpacingValues } = await import('../../../../tools/visual/spacing.ts');
  const root = fileURLToPath(new URL('../../../../', import.meta.url));
  assert.ok(contract.components.includes('NativeCarousel'));
  assert.ok(contract.components.includes('Accordion'));
  assert.ok(contract.components.includes('ModalProvider'));
  assert.deepEqual(contract.states, Object.keys(PRESET_STATE_SELECTORS));
  assert.equal(contract.spacingStepRpx, SPACING_STEP_RPX);
  assert.deepEqual(contract.spacingValuesRpx, collectSpacingValues([path.join(root, 'src')]));
  assert.ok(contract.spacingValuesRpx.every(isSpacingValue));
  assert.ok(Object.isFrozen(contract) && Object.isFrozen(contract.components) &&
    Object.isFrozen(contract.states) && Object.isFrozen(contract.spacingValuesRpx));
  assert.doesNotMatch(JSON.stringify(contract), /(?:[A-Za-z]:\\\\|\/src\/components\/)/);
});
