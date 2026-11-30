import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { normalizeCss } from '../../src/core/utilities/keys';
import { renderRules, type UtilityRule } from '../../src/core/utilities/rules';
import { extractUtilityRules, type ExtractOptions, type Source } from './extract';
import { createPresetCompiler } from './presets';

// Генератор таблицы утилит: разбирает исходники проекта компилятором TypeScript и пишет два
// генерата кита (вне git, у каждого проекта свои):
//   core/_utilities.scss   — классы утилит под значения, найденные в коде проекта;
//   core/_field-sizes.scss — числовые высоты для полей (`height_56` ставит ещё и `--input-height`);
//   core/_scale.scss, core/scale.ts — масштаб (`--rpx` по полосам и те же базы для `sizes` у Img).

export interface UtilitiesConfig extends ExtractOptions {
  /** Папки исходников — от `root`. */
  readonly scan: readonly string[];

}

export const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_CSS = path.join(LIB, 'src', 'core', '_utilities.scss');
const OUT_FIELDS = path.join(LIB, 'src', 'core', '_field-sizes.scss');
const OUT_PRESET_TS = path.join(LIB, 'src', 'core', 'Preset', 'Preset.generated.ts');
const OUT_PRESET_CSS = path.join(LIB, 'src', 'core', 'Preset', '_preset-generated.scss');
/** Код самого генератора: его правка подхватывается только новым процессом. */
export const OWN_SOURCES = [path.join(LIB, 'tools'), path.join(LIB, 'src', 'core', 'utilities'), path.join(LIB, 'src', 'core', 'Preset')];
const SKIP = /(^|[\\/])(node_modules|\.next|dist|generated|\.git|public)([\\/]|$)|\.d\.ts$|\.(test|spec)\.tsx?$/;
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

type CachedSource = { mtime: number; text: string };

function isMissingSource(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

/** A watch scan can retain a filename after a case-only rename or concurrent deletion. */
export function readSource(file: string, cache: Map<string, CachedSource>): Source | null {
  try {
    const mtime = fs.statSync(file).mtimeMs;
    const cached = cache.get(file);
    if (cached && cached.mtime === mtime) return { file, text: cached.text };

    const text = fs.readFileSync(file, 'utf8');
    cache.set(file, { mtime, text });
    return { file, text };
  } catch (error) {
    if (!isMissingSource(error)) throw error;
    cache.delete(file);
    return null;
  }
}

function writeIfChanged(file: string, content: string): boolean {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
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
        for (const target of targets) bases.push(target.replace('*', rest));
      }
    }
    for (const base of bases) for (const file of candidates(base)) if (known.has(file)) return file;
    return undefined;
  };
}

export function createUtilities(root: string, config: UtilitiesConfig) {
  const cache = new Map<string, CachedSource>();
  const { paths, files: configFiles } = readPathAliases(root);
  configFiles.add(path.join(LIB, 'package.json'));

  function readSources(): Source[] {
    const files = config.scan.flatMap((dir) => walk(path.resolve(root, dir)));
    const alive = new Set(files);
    for (const file of cache.keys()) if (!alive.has(file)) cache.delete(file);
    return files.flatMap((file) => {
      const source = readSource(file, cache);
      return source ? [source] : [];
    });
  }


  function build(): boolean {
    const started = performance.now();
    const sources = readSources();
    const presets = createPresetCompiler();
    const rules = extractUtilityRules(sources, { ...config, resolveModule: createSourceResolver(paths, new Set(sources.map((s) => s.file))) }, presets.collect);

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
    const compiled = presets.render();
    const changed = [
      writeIfChanged(OUT_CSS, css),
      writeIfChanged(OUT_FIELDS, fields),
      writeIfChanged(OUT_PRESET_TS, compiled.ts),
      writeIfChanged(OUT_PRESET_CSS, compiled.scss),
    ].some(Boolean);

    const ms = Math.round(performance.now() - started);
    console.log(`[ui:utilities] ${changed ? '✓ обновлено' : 'без изменений'}: ${unique.size} классов, ${(Buffer.byteLength(css) / 1024).toFixed(1)} КБ за ${ms} мс; preset programs: ${compiled.count}/${compiled.slots} declarations; ${Object.keys(compiled.atoms).length} raw literals`);
    console.log('[ui:surface-inventory]', JSON.stringify({ sources: compiled.surfaceInventory.length,
      variants: compiled.surfaceInventory.reduce((sum, source) => sum + source.programs, 0),
      largest: [...compiled.surfaceInventory].sort((a, b) => b.programs - a.programs).slice(0, 10) }));
    console.log('[ui:broadcast-inventory]', JSON.stringify({ pairs: compiled.broadcastCount,
      opaqueSpreads: compiled.broadcastOwners.length, firstOpaqueSpreads: compiled.broadcastOwners.slice(0, 8) }));
    return true;
  }

  /** Пересборка на правку исходников; `onOwnChange` — правка самого генератора. */
  function watch(onOwnChange: () => void): () => void {
    const disposers: (() => void)[] = [];
    // Config values are held by the worker, so edits (including inherited configs) restart it.
    disposers.push(watchPathAliases(configFiles, onOwnChange));
    for (const dir of OWN_SOURCES) {
      const watcher = fs.watch(dir, { recursive: true }, (_event, file) => {
        if (file && /\.(ts|mjs)$/.test(String(file)) && !String(file).endsWith('Preset.generated.ts')) onOwnChange();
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
        if (!/\.tsx?$/.test(changed) || SKIP.test(path.relative(full, changed)) || isOwn(changed)) return;
        clearTimeout(timer);
        timer = setTimeout(build, 200);
      });
      disposers.push(() => watcher.close());
    }
    if (!build()) {
      disposers.forEach(close => close());
      throw new Error('Frontend utility generation failed');
    }
    return () => {
      clearTimeout(timer);
      disposers.forEach(close => close());
    };
  }

  return { build, watch };
}
