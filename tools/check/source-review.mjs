import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { jsxFormatRule } from './rules/jsx-format.mjs';
import { checkDComponentAuthoring } from './rules/component-anatomy.mjs';
import { publicComponents } from './component-catalog.mjs';
import { registerFrontendSources } from '../registration.mjs';

const libraryRoot = fileURLToPath(new URL('../../', import.meta.url));

/** Read-only snapshot of this installed Frontend's actual public source contract.
 * No host config, project paths, source text, generated files or browser imports.
 * Call on explicit trusted review preparation, not per component or Figma node. */
export async function readDesignContract() {
  await registerFrontendSources();
  const [{ PRESET_STATE_SELECTORS }, { SPACING_STEP_RPX, collectSpacingValues }] = await Promise.all([
    import('../../src/core/Preset/PresetStates.ts'),
    import('../visual/spacing.ts'),
  ]);
  return Object.freeze({
    components: Object.freeze(publicComponents(libraryRoot).map(item => item.name)),
    states: Object.freeze(Object.keys(PRESET_STATE_SELECTORS)),
    spacingStepRpx: SPACING_STEP_RPX,
    // Observed source usage only, not a closed catalogue of permitted values.
    spacingValuesRpx: Object.freeze(collectSpacingValues([path.join(libraryRoot, 'src')])),
  });
}

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const valid = file => typeof file === 'string' && /^src\/(?:[^/]+\/)*[^/]+\.tsx$/.test(file)
  && !file.split('/').some(part => part === '.' || part === '..') && !/[\\:\x00-\x1f]/.test(file)
  && !/\.(?:test|spec|type-test|typecheck|d)\.tsx$/.test(file);
const dRole = file => /^src\/(?:shared|cms)\/ui\/D[A-Z][A-Za-z0-9]*(?:\/|$)/.test(file);
const relativeInside = (root, file) => {
  const rel = path.relative(root, file);
  return rel && !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
};

/** Read-only, bounded authoring checks; no project config, emit, runtime or full typecheck. */
export function reviewSource(root, files) {
  root = fs.realpathSync(root);
  if (!Array.isArray(files) || !files.length || files.length > 100 || new Set(files).size !== files.length || !files.every(valid)) {
    throw new Error('Expected 1..100 unique project-relative src/*.tsx source paths');
  }
  const checked = [], findings = [];
  let total = 0;
  for (const file of [...files].sort()) {
    const absolute = path.resolve(root, file);
    const real = fs.realpathSync(absolute);
    if (!relativeInside(root, real) || path.relative(absolute, real) || !fs.lstatSync(absolute).isFile()) throw new Error('Unsafe or missing source: ' + file);
    const stat = fs.statSync(real);
    total += stat.size;
    if (stat.size > 512 * 1024 || total > 8 * 1024 * 1024) throw new Error('Source review input limit exceeded');
    const bytes = fs.readFileSync(real);
    const source = ts.createSourceFile(real, new TextDecoder('utf-8', { fatal: true }).decode(bytes), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    checked.push({ file, sha256: digest(bytes) });
    const report = (rule, item) => findings.push({ file, rule, ...item });
    for (const item of source.parseDiagnostics) {
      const pos = source.getLineAndCharacterOfPosition(item.start ?? 0);
      report('typescript-syntax', { line: pos.line + 1, column: pos.character + 1, message: ts.flattenDiagnosticMessageText(item.messageText, '\n') });
    }
    if (!source.parseDiagnostics.length) {
      for (const item of jsxFormatRule.check(source)) report('DX-N03/jsx-format', item);
      if (dRole(file)) for (const item of checkDComponentAuthoring(source)) report('DX-U02/d-authoring', item);
    }
  }
  return { version: 1, profile: 'frontend-source', ok: findings.length === 0, checked,
    findings: findings.slice(0, 100), omitted: Math.max(0, findings.length - 100),
    coverage: ['typescript-syntax', 'DX-N03/jsx-format', 'DX-U02/d-authoring (D-role source only)'] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [flag, root, separator, ...files] = process.argv.slice(2);
    if (flag !== '--root' || !root || !path.isAbsolute(root) || separator !== '--') throw new Error('Usage: node source-review.mjs --root ABS_DIR -- src/...tsx');
    const result = reviewSource(root, files);
    process.stdout.write(JSON.stringify(result) + '\n');
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    process.stdout.write(JSON.stringify({ version: 1, profile: 'frontend-source', ok: false, error: String(error.message) }) + '\n');
    process.exitCode = 2;
  }
}
