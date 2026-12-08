import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { normalizeCss } from '../../src/core/utilities/keys';
import { renderRules, type UtilityRule } from '../../src/core/utilities/rules';
import { createSourceFactsCache, extractUtilityRules, type ExtractOptions, type Source } from './extract';
import { createPresetCompiler } from './presets';
import type { ResponsiveDefinition } from '../../src/core/base/responsive-definition';
import { certifyPresetDelivery, readPresetStylesheetInventory, renderComponentStylesBridge,
  type PresetDelivery, type PresetStylesheetInventory } from './preset-delivery';

// Генератор таблицы утилит: разбирает исходники проекта компилятором TypeScript и пишет два
// генерата кита (вне git, у каждого проекта свои):
//   core/_utilities.scss   — классы утилит под значения, найденные в коде проекта;
//   core/_field-sizes.scss — числовые высоты для полей (`height_56` ставит ещё и `--input-height`);
//   core/_scale.scss, core/scale.ts — масштаб (`--rpx` по полосам и те же базы для `sizes` у Img).

export interface UtilitiesConfig extends ExtractOptions {
  /** Папки исходников — от `root`. */
  readonly scan: readonly string[];
  readonly responsive: ResponsiveDefinition;
  readonly presetDelivery?: PresetDelivery;
  readonly outputDirectory?: string;
}

export const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function projectionPaths(directory: string) {
  return {
    OUT_CSS: path.join(directory, '_utilities.scss'), OUT_FIELDS: path.join(directory, '_field-sizes.scss'),
    OUT_PRESET_TS: path.join(directory, 'Preset/Preset.generated.ts'),
    OUT_PRESET_CSS: path.join(directory, 'Preset/du.g.module.css'),
    OUT_COMPONENT_PRESET_CSS: path.join(directory, 'Preset/dpc.g.module.css'),
    OUT_PRESET_GLOBAL_CSS: path.join(directory, 'Preset/du.g.css'),
    OUT_CANONICAL_PRESET_GLOBAL_CSS: path.join(directory, 'Preset/dpu.g.css'),
    OUT_COMPONENT_PRESET_GLOBAL_CSS: path.join(directory, 'Preset/dpc.g.css'),
    OUT_COMPONENT_STYLES: path.join(directory, 'Preset/ComponentStyles.generated.ts'),
  };
}
// Old checkout projections are excluded from compiler input; they are never read or overwritten.
const LEGACY_GENERATED_INPUTS = new Set(Object.values(projectionPaths(path.join(LIB, 'src/core'))));
const LEGACY_PRESET_CSS = ['_preset-generated.scss', 'Preset.generated.module.css']
  .map(name => path.join(LIB, 'src', 'core', 'Preset', name));
/** Код самого генератора: его правка подхватывается только новым процессом. */
export const OWN_SOURCES = [path.join(LIB, 'tools'), path.join(LIB, 'src', 'core', 'utilities'), path.join(LIB, 'src', 'core', 'Preset')];
const SKIP = /(^|[\\/])(node_modules|\.next[^\\/]*|dist|generated|\.git|\.delba|public)([\\/]|$)|\.d\.ts$|\.(test|spec)\.tsx?$/;
const BANNER = '// AUTO-GENERATED: tools/utilities (npm run ui:build). Не править руками.\n';

const isOwn = (file: string) => OWN_SOURCES.some((dir) => file.startsWith(dir + path.sep));

/**
 * Файлы `.ts/.tsx` папки скана. SKIP проверяется по пути ОТ корня скана, а не по абсолютному: кит,
 * поставленный git-зависимостью, сам лежит в `<проект>/node_modules/@delba/frontend` — по полному пути
 * он выпал бы целиком, а `node_modules` внутри корня скана должен пропускаться, как и раньше.
 */
export function walk(root: string, dir = root, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (SKIP.test(path.relative(root, full))) continue;
    if (entry.isDirectory()) walk(root, full, out);
    else if (/\.tsx?$/.test(entry.name) && !isOwn(full)) out.push(full);
  }
  return out;
}

/** Resolve extends/baseUrl using the same config parser as TypeScript, tracking config inputs for watch. */
export function readPathAliases(root: string): { paths: Record<string, string[]>; files: Set<string> } {
  const files = new Set(['tsconfig.json', 'tsconfig.base.json'].map((name) => path.join(root, name)));
  const file = [...files].find((candidate) => fs.existsSync(candidate));
  if (!file) return { paths: {}, files };
  const parsed = ts.getParsedCommandLineOfConfigFile(file, {}, {
    ...ts.sys,
    readFile: (name) => {
      if (name.endsWith('.json')) files.add(path.resolve(name));
      return ts.sys.readFile(name);
    },
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  });
  const options = parsed?.options;
  const pathsBase = options?.baseUrl ?? (typeof options?.pathsBasePath === 'string' ? options.pathsBasePath : root);
  const paths = Object.fromEntries(Object.entries(options?.paths ?? {}).map(([pattern, targets]) =>
    [pattern, targets.map((target) => path.resolve(pathsBase, target))]));
  return { paths, files };
}

/** Config dependency edits need a fresh worker, not a build with the old resolver snapshot. */
export function watchPathAliases(files: ReadonlySet<string>, onChange: () => void): () => void {
  const watchers = [...new Set([...files].map((file) => path.dirname(file)))].flatMap((dir) => {
    if (!fs.existsSync(dir)) return [];
    return [fs.watch(dir, (_event, file) => {
      if (file && files.has(path.join(dir, String(file)))) onChange();
    })];
  });
  return () => watchers.forEach((watcher) => watcher.close());
}

const candidates = (base: string) => [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')];

type CachedSource = { mtime: number; text: string; size?: number; ctime?: number };

function isMissingSource(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

/** A watch scan can retain a filename after a case-only rename or concurrent deletion. */
export function readSource(file: string, cache: Map<string, CachedSource>): Source | null {
  try {
    const { mtimeMs: mtime, ctimeMs: ctime, size } = fs.statSync(file);
    const cached = cache.get(file);
    if (cached && cached.mtime === mtime && cached.ctime === ctime && cached.size === size) return { file, text: cached.text };

    const text = fs.readFileSync(file, 'utf8');
    cache.set(file, { mtime, ctime, size, text });
    return { file, text };
  } catch (error) {
    if (!isMissingSource(error)) throw error;
    cache.delete(file);
    return null;
  }
}

function writeIfChanged(file: string, content: string): boolean {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  return true;
}

export function createSourceResolver(paths: Record<string, string[]>, known: ReadonlySet<string>) {
  const options: ts.CompilerOptions = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
    resolvePackageJsonImports: true,
    allowImportingTsExtensions: true,
  };
  const cache = ts.createModuleResolutionCache(process.cwd(), value => value, options);
  const sourceNames = new Map([...known].map(file => [file.replace(/\\/g, '/'), file]));
  return (fromFile: string, specifier: string): string | undefined => {
    if (specifier.startsWith('#')) {
      const resolved = ts.resolveModuleName(specifier, fromFile, options, ts.sys, cache).resolvedModule;
      return resolved ? sourceNames.get(resolved.resolvedFileName.replace(/\\/g, '/')) : undefined;
    }
    const bases: string[] = [];
    if (specifier.startsWith('.')) bases.push(path.resolve(path.dirname(fromFile), specifier));
    for (const [pattern, targets] of Object.entries(paths)) {
      const star = pattern.indexOf('*');
      const prefix = star < 0 ? pattern : pattern.slice(0, star);
      const suffix = star < 0 ? '' : pattern.slice(star + 1);
      if (star < 0 ? specifier === pattern : specifier.startsWith(prefix) && specifier.endsWith(suffix)) {
        const rest = star < 0 ? '' : specifier.slice(prefix.length, specifier.length - suffix.length);
        // The wildcard comes from an import and uses '/', while absolute
        // tsconfig targets use native separators. Match the scanner's paths.
        for (const target of targets) bases.push(path.resolve(target.replace('*', rest)));
      }
    }
    for (const base of bases) for (const file of candidates(base)) if (known.has(file)) return file;
    // Public package exports are real barrel edges too. Resolve them with the
    // owning package's conditions, retaining only files already admitted to scan.
    const resolved = ts.resolveModuleName(specifier, fromFile, options, ts.sys, cache).resolvedModule;
    return resolved ? sourceNames.get(resolved.resolvedFileName.replace(/\\/g, '/')) : undefined;
  };
}

const digest = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

/** Receipt is only proof that the existing generated files match the
 * same inputs. Missing, damaged or differently owned output always rebuilds. */
export function readGenerationReceipt(file: string, input: string, outputs: readonly string[]): boolean {
  try {
    const receipt = JSON.parse(fs.readFileSync(file, 'utf8')) as { input?: unknown; outputs?: unknown };
    const recorded = receipt.outputs;
    return receipt.input === input && Array.isArray(recorded) &&
      recorded.length === outputs.length &&
      outputs.every((output, index) => recorded[index] === digest(fs.readFileSync(output)));
  } catch { return false; }
}

export function writeGenerationReceipt(file: string, input: string, outputs: readonly string[]) {
  const receipt = JSON.stringify({ input, outputs: outputs.map(output => digest(fs.readFileSync(output))) });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeIfChanged(file, receipt);
}

// The implementation directories are tiny relative to the application AST.
// Hash them too: extractor/registry changes must never reuse old output.
function implementationInputs(directory: string, out: string[] = []): string[] {
  if (!fs.existsSync(directory)) return out;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isSymbolicLink() || /^(?:node_modules|\.git|\.next.*|dist|\.verification|\.delba)$/.test(entry.name)) continue;
    if (entry.isDirectory()) implementationInputs(file, out);
    else if (/\.(?:[cm]?ts|tsx|[cm]?js|json|scss|css)$/.test(entry.name) &&
      !LEGACY_GENERATED_INPUTS.has(file) && !LEGACY_PRESET_CSS.includes(file)) out.push(file);
  }
  return out;
}

const COMPILER_DEPENDENCIES = [
  'src/core/layout/box.ts', 'src/core/base/shared-props.ts',
  'src/core/base/responsive.ts', 'src/core/base/breakpoints.ts',
  'src/core/base/responsive-definition.ts', 'src/core/base/typography.ts',
].map(file => path.join(LIB, file));

function compilerImplementationDigest(): string {
  const hash = createHash('sha256');
  const files = [...new Set([...OWN_SOURCES.flatMap(directory => implementationInputs(directory)), ...COMPILER_DEPENDENCIES.filter(file => fs.existsSync(file))])].sort();
  for (const file of files) {
    // All generated projections are excluded by implementationInputs.
    hash.update(JSON.stringify(file)).update(digest(fs.readFileSync(file)));
  }
  return hash.digest('hex');
}
const loadedImplementation = compilerImplementationDigest();

export function createUtilities(root: string, config: UtilitiesConfig) {
  const directory = config.outputDirectory ?? path.join(root, '.delba/frontend');
  const { OUT_CSS, OUT_FIELDS, OUT_PRESET_TS, OUT_PRESET_CSS, OUT_COMPONENT_PRESET_CSS,
    OUT_PRESET_GLOBAL_CSS, OUT_CANONICAL_PRESET_GLOBAL_CSS, OUT_COMPONENT_PRESET_GLOBAL_CSS,
    OUT_COMPONENT_STYLES } = projectionPaths(directory);
  const OUTPUTS = Object.values(projectionPaths(directory));
  const RECEIPT = path.join(directory, 'utilities-receipt.json');
  const cache = new Map<string, CachedSource>();
  const facts = createSourceFactsCache();
  const { paths, files: configFiles } = readPathAliases(root);
  configFiles.add(path.join(directory, 'theme.generated.ts'));
  configFiles.add(path.join(LIB, 'package.json'));
  for (const file of COMPILER_DEPENDENCIES) configFiles.add(file);

  function readSources(): Source[] {
    const files = [...new Set(config.scan.flatMap((dir) => walk(path.resolve(root, dir))))].sort();
    const alive = new Set(files);
    for (const file of cache.keys()) if (!alive.has(file)) cache.delete(file);
    return files.flatMap((file) => {
      const source = readSource(file, cache);
      return source ? [source] : [];
    });
  }


  function fingerprint(sources: readonly Source[], stylesheets: PresetStylesheetInventory) {
    const hash = createHash('sha256');
    const add = (file: string, value: string | Buffer) => {
      hash.update(JSON.stringify(file)).update(digest(value)).update('\n');
    };
    add('contract', JSON.stringify({
      schema: 4, root, node: process.version, typescript: ts.version,
      presetDelivery: config.presetDelivery ?? 'canonical',
      responsive: config.responsive,
      scan: config.scan, authoredRoot: config.authoredRoot, implementationRoot: config.implementationRoot,
      seeds: config.seeds, typography: config.typography, paths,
    }));
    const inputs = new Map([...sources, ...stylesheets.styles, ...stylesheets.scripts].map(source => [source.file, source]));
    const known = new Set(inputs.keys());
    for (const [file, source] of [...inputs].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) add(file, source.text);
    add('stylesheet-inventory', JSON.stringify(stylesheets.unresolved));
    const implementation = new Set([
      ...implementationInputs(path.join(LIB, 'tools')),
      ...implementationInputs(path.join(LIB, 'src', 'core')),
      ...configFiles,
      path.join(root, 'package.json'), path.join(root, 'pnpm-lock.yaml'),
      path.join(root, 'pnpm-workspace.yaml'),
    ]);
    for (const file of [...implementation].sort()) {
      if (known.has(file)) continue;
      try { add(file, fs.readFileSync(file)); }
      catch (error) {
        if (!isMissingSource(error)) throw error;
        add(file, 'missing');
      }
    }
    return hash.digest('hex');
  }

  function build(): boolean {
    const started = performance.now();
    if (compilerImplementationDigest() !== loadedImplementation) {
      throw new Error('Frontend compiler implementation changed; restart its dev owner before generating.');
    }
    const sources = readSources();
    const stylesheets = readPresetStylesheetInventory(root, config.scan, LIB);
    const input = fingerprint(sources, stylesheets);
    if (readGenerationReceipt(RECEIPT, input, OUTPUTS)) {
      console.log(`[ui:utilities] cached generation (${Math.round(performance.now() - started)} ms)`);
      return true;
    }
    const presets = createPresetCompiler();
    const extractStarted = performance.now();
    const rules = extractUtilityRules(sources, { ...config, resolveModule: createSourceResolver(paths, new Set(sources.map((s) => s.file))) }, presets.collect, facts);
    const extractMs = Math.round(performance.now() - extractStarted);

    const unique = new Map<string, UtilityRule>();
    const collisions: string[] = [];
    for (const rule of rules) {
      const existing = unique.get(rule.className);
      if (existing && normalizeCss(existing.declaration) !== normalizeCss(rule.declaration)) collisions.push(`${rule.className}: «${existing.declaration}» ≠ «${rule.declaration}»`);
      else unique.set(rule.className, rule);
    }

    if (collisions.length) {
      console.error(`[ui:utilities] ✗ разные значения дали одно имя класса (${collisions.length}):`);
      for (const line of collisions.slice(0, 20)) console.error(`    ${line}`);
      return false;
    }

    // Модуль поля печатает `.height_#{$t}`: имя класса выдерживает только целое неотрицательное число.
    const isFieldHeight = (entry: unknown): entry is number => typeof entry === 'number' && Number.isInteger(entry) && entry >= 0;
    const heights = [...new Set([...unique.values()].filter((r) => r.utility.name === 'h').map((r) => r.entry).filter(isFieldHeight))].sort((a, b) => a - b);

    const css = `${BANNER}\n${renderRules([...unique.values()])}\n`;
    const fields = `${BANNER}\n$height-values: (${heights.join(', ')}) !default;\n`;
    const emitStarted = performance.now();
    const compiled = presets.render(config.responsive);
    const delivery = certifyPresetDelivery(config.presetDelivery ?? 'canonical', stylesheets, LIB,
      [...unique.values()].map(rule => rule.declaration), directory);
    const emitMs = Math.round(performance.now() - emitStarted);
    const changed = [
      writeIfChanged(OUT_CSS, css),
      writeIfChanged(OUT_FIELDS, fields),
      writeIfChanged(OUT_PRESET_GLOBAL_CSS, compiled.css),
      writeIfChanged(OUT_CANONICAL_PRESET_GLOBAL_CSS, compiled.canonicalCss),
      writeIfChanged(OUT_COMPONENT_PRESET_GLOBAL_CSS, compiled.componentCss),
      writeIfChanged(OUT_PRESET_CSS, compiled.cssModule),
      writeIfChanged(OUT_COMPONENT_PRESET_CSS, compiled.componentCssModule),
      writeIfChanged(OUT_PRESET_TS, compiled.ts.replace('"./PresetPrograms"', '"@delba/frontend/generated-types"')),
      writeIfChanged(OUT_COMPONENT_STYLES, renderComponentStylesBridge(delivery.mode)),
    ].some(Boolean);

    writeGenerationReceipt(RECEIPT, input, OUTPUTS);
    const ms = Math.round(performance.now() - started);
    console.log(`[ui:utilities] ${changed ? '✓ обновлено' : 'без изменений'}: ${unique.size} классов, ${(Buffer.byteLength(css) / 1024).toFixed(1)} КБ за ${ms} мс; preset programs: ${compiled.count}/${compiled.slots} declarations; ${Object.keys(compiled.atoms).length} raw literals; extract ${extractMs} ms, emit ${emitMs} ms`);
    console.log('[ui:surface-inventory]', JSON.stringify({ sources: compiled.surfaceInventory.length,
      variants: compiled.surfaceInventory.reduce((sum, source) => sum + source.programs, 0),
      largest: [...compiled.surfaceInventory].sort((a, b) => b.programs - a.programs).slice(0, 10) }));
    console.log('[ui:delivery-inventory]', JSON.stringify({ aliases: Object.keys(compiled.bundles).length,
      estimatedBytes: compiled.bundleCost, budgetBytes: compiled.bundleBudget }));
    console.log('[ui:broadcast-inventory]', JSON.stringify({ pairs: compiled.broadcastCount,
      opaqueSpreads: compiled.broadcastOwners.length, firstOpaqueSpreads: compiled.broadcastOwners.slice(0, 8) }));
    console.log('[ui:preset-delivery]', JSON.stringify(delivery));
    return true;
  }

  /** Пересборка на правку исходников; `onOwnChange` — правка самого генератора. */
  function watch(onOwnChange: () => void): () => void {
    const disposers: (() => void)[] = [];
    const scanned = config.scan.map(directory => path.resolve(root, directory));
    for (const source of readPresetStylesheetInventory(root, config.scan, LIB).styles)
      if (!scanned.some(directory => source.file.startsWith(directory + path.sep))) configFiles.add(source.file);
    // Config values are held by the worker, so edits (including inherited configs) restart it.
    disposers.push(watchPathAliases(configFiles, onOwnChange));
    for (const dir of OWN_SOURCES) {
      const watcher = fs.watch(dir, { recursive: true }, (_event, file) => {
        if (file && /\.(ts|mjs)$/.test(String(file)) && !(OUTPUTS as readonly string[]).includes(path.join(dir, String(file)))) onOwnChange();
      });
      disposers.push(() => watcher.close());
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    for (const dir of config.scan) {
      const full = path.resolve(root, dir);
      if (!fs.existsSync(full)) continue;
      const watcher = fs.watch(full, { recursive: true }, (_event, file) => {
        if (!file) return;
        const changed = path.join(full, String(file));
        if (!/\.(?:[cm]?[jt]sx?|scss|css)$/.test(changed) || SKIP.test(path.relative(full, changed)) || isOwn(changed) ||
            (OUTPUTS as readonly string[]).includes(changed) || LEGACY_PRESET_CSS.includes(changed)) return;
        cache.delete(changed);
        clearTimeout(timer);
        timer = setTimeout(() => { try { build(); } catch (error) { console.error(error); } }, 200);
      });
      disposers.push(() => watcher.close());
    }
    try {
      if (!build()) throw new Error('Frontend utility generation failed');
    } catch (error) {
      disposers.forEach(close => close());
      throw error;
    }
    return () => {
      clearTimeout(timer);
      disposers.forEach(close => close());
    };
  }

  return { build, watch };
}
