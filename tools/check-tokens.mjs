#!/usr/bin/env node
// Договор темы: какие CSS-переменные и атрибутные правила библиотека берёт у проекта и чего
// проект не дал. typecheck такое не ловит — без токена молча пропадает цвет или отступ.
//
//   node <UI>/tools/check-tokens.mjs <папки или файлы стилей проекта…> [--with-defaults] [--strict]
//   node <UI>/tools/check-tokens.mjs --list          → договор списком
//
// В договор входит:
//   • токен, который читается как `var(--x)` без запасного значения и не задаётся самой
//     библиотекой (её `--collapse-gap-*`, `--inline-*` и т.п. — внутренние, не в счёт);
//   • семейство, которое читается через интерполяцию (`var(--font-#{$variant})`) — хватает
//     хотя бы одного токена с таким префиксом;
//   • атрибутные правила порядка (`[data-order-mobile]`); hide генерируется из layout-пропа.
//   • служебные роли типографики (`--font-body`…, `TEXT_ROLES` в core/base/typography.ts), хоть кит
//     и читает их с фолбэком на прежний вариант: фолбэк — для тем, написанных до ролей.
// Токен, стоящий фолбэком другого (`var(--a, var(--b))`), в договор не входит.
// `--with-defaults` засчитывает стартовую тему `theme/tokens.default.scss`; `--typography h1,p1` —
// варианты проекта из delba.config.ts → delbaFrontend: у каждого в теме должен быть `--font-<имя>`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { reportLegacy } from './check-migration.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENERATED = new Set([
  '_utilities.scss', '_field-sizes.scss', '_scale.scss', '_motion.scss',
  '_scrollbar-policy.scss', 'scrollbar-config.ts', 'theme.css', 'theme.generated.ts',
  '_responsive-generated.scss', '_typography-generated.scss',
  'Preset.generated.ts', 'ComponentStyles.generated.ts', '_preset-generated.scss',
]);
// Генераты шкур несут токены ПРОЕКТА из его словарей — в договор кита они не входят.
const GENERATED_SKIN = new Set(['_tokens.scss', '_classes.scss'].map((name) => path.join(ROOT, 'src', 'skin', name)));
// Заглушки в тестах — не потребители темы: их значения в договор токенов не идут.
const TEST_FILE = /\.test\.tsx?$/;
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'tools', 'theme', 'assets']);
const PROP_PREFIX_LIST = /ROOT_DATA_PROP_PREFIXES/;
// Переименования договора: старое имя в теме проекта → новое. Одно место — и для подсказки, и для README.
// Кит говорит ролями: статус по смыслу, а не по цвету (2026-09-23). Роли бренда `--secondary*` и
// `--tertiary` кит больше не занимает под служебное — плейсхолдер и disabled читают `--text-muted`, рамка
// SwitchButton — `--line`; сами роли остаются проекту, поэтому в таблице их нет.
export const RENAMED = {
  '--red': '--error',
  '--error-color': '--error',
  '--red-light': '--error-light',
  '--green': '--success',
  '--success-color': '--success',
  '--yellow': '--warning',
  '--gray': '--text-muted',
  '--gray-light': '--line',
};

function walk(target, ext, out = []) {
  if (!fs.existsSync(target)) return out;
  if (fs.statSync(target).isFile()) {
    if (ext.test(target)) out.push(target);
    return out;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(target, entry.name), ext, out);
    } else if (ext.test(entry.name) && !GENERATED.has(entry.name) && !GENERATED_SKIN.has(path.join(target, entry.name)) && !TEST_FILE.test(entry.name)) {
      out.push(path.join(target, entry.name));
    }
  }
  return out;
}

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** При config.motion шкала редактируется только в конфиге; тема не подменяет генерат. */
export function motionTokenDuplicates(styles, generated) {
  const declarations = (text) => [...stripComments(text).matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((match) => match[1]);
  const configured = new Set(declarations(generated));
  return [...new Set(declarations(styles).filter((name) => configured.has(name)))];
}

function add(map, key, user) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(user);
}

/** Роли типографики → прежний вариант: разбор `TEXT_ROLES` ядра, чтобы не держать второй список. */

/** Токены, стоящие фолбэком другого `var()`: `var(--a, var(--b))` → --b. */
function fallbackTokens(code) {
  const out = new Set();
  const stack = [];
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i];
    if (char === '(') {
      const isVar = code.slice(i - 3, i) === 'var';
      const name = isVar && stack.some((frame) => frame.isVar && frame.comma) && /^\s*(--[A-Za-z0-9_-]+)/.exec(code.slice(i + 1, i + 80))?.[1];
      if (name) out.add(name);
      stack.push({ isVar, comma: false });
    } else if (char === ')') stack.pop();
    else if (char === ',' && stack.length) stack[stack.length - 1].comma = true;
  }
  return out;
}

export function readContract(root = ROOT) {
  const required = new Map();
  const families = new Map();
  const attributes = new Map();
  const internal = new Set();
  // The motion generator now owns the starter scale, semantic defaults and easing roles.
  // Preset's canonical fallback variables are assigned by its runtime executor;
  // their finite indexed names are not inputs that a consumer theme must declare.
  const internalPrefixes = new Set(['--t-d-', '--t-m-', '--t-t-f-', '--ui_pm2_f', '--ui_pm2_r']);

  // Generated application projections exist outside src today. Legacy outputs
  // can still be present under src and do not define the library's theme contract.
  for (const file of walk(path.join(root, 'src'), /\.(ts|tsx|scss)$/)) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    const user = path.relative(root, file).split(path.sep)[0];

    const fallbacks = fallbackTokens(code);
    for (const m of code.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)(#\{|\$\{)?\s*(,)?/g)) {
      if (m[2]) add(families, m[1], user);
      else if (!m[3] && !fallbacks.has(m[1])) add(required, m[1], user);
    }
    for (const m of code.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) internal.add(m[1]);
    for (const m of code.matchAll(/['"`](--[A-Za-z0-9_-]+)['"`]/g)) {
      if (!m[1].startsWith('--t-d-')) internal.add(m[1]);
    }
    for (const m of code.matchAll(/['"`](--[A-Za-z0-9_-]+?)\$\{/g)) {
      // Общая шкала читается по имени из темы; она не является внутренней переменной компонента.
      if (m[1] !== '--t-d-') internalPrefixes.add(m[1]);
    }
    if (!PROP_PREFIX_LIST.test(code)) {
      for (const m of code.matchAll(/\b(data-order-(?:mobile|tablet|pc))\b/g)) add(attributes, m[1], user);
    }
  }

  const ownPrefix = (name) => [...internalPrefixes].some((prefix) => name.startsWith(prefix));
  const tokens = [...required]
    .filter(([name]) => !internal.has(name) && !ownPrefix(name))
    .sort(([a], [b]) => a.localeCompare(b));
  const tokenFamilies = [...families]
    .filter(([prefix]) => ![...internal].some((name) => name.startsWith(prefix)) && !ownPrefix(prefix))
    .sort(([a], [b]) => a.localeCompare(b));

  return {
    tokens: new Map(tokens.map(([name, users]) => [name, [...users].sort()])),
    families: new Map(tokenFamilies.map(([prefix, users]) => [prefix, [...users].sort()])),
    attributes: new Map([...attributes].sort(([a], [b]) => a.localeCompare(b)).map(([name, users]) => [name, [...users].sort()])),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--with-defaults')) throw new Error('Use a complete Frontend configuration; theme fallback is unsupported');
  const contract = readContract();

  if (args.includes('--list')) {
    for (const name of contract.tokens.keys()) console.log(name);
    for (const prefix of contract.families.keys()) console.log(`${prefix}*`);
    for (const attr of contract.attributes.keys()) console.log(`[${attr}]`);
    process.exit(0);
  }

  const typographyAt = args.indexOf('--typography');
  const motionAt = args.indexOf('--generated-motion');
  if (typographyAt >= 0) throw new Error('Typography is validated from the complete Frontend configuration');
  const targets = args.filter((arg, i) => !arg.startsWith('--') && (typographyAt < 0 || i !== typographyAt + 1) && (motionAt < 0 || i !== motionAt + 1));
  // Стили по путям кита 1.x не соберутся вовсе — это важнее недостающего токена.
  if (!reportLegacy(targets)) process.exit(1);
  const files = targets.flatMap((target) => walk(path.resolve(target), /\.(scss|css)$/));
  if (motionAt >= 0) {
    const generatedFile = args[motionAt + 1];
    if (!generatedFile || !fs.existsSync(generatedFile)) {
      console.error('[ui:tokens] ✗ нет шкалы motion — выполни delba frontend build');
      process.exit(1);
    }
    const generated = fs.readFileSync(generatedFile, 'utf8');
    const duplicates = files.flatMap((file) => motionTokenDuplicates(fs.readFileSync(file, 'utf8'), generated).map((name) => `${name} ← ${path.relative(process.cwd(), file)}`));
    if (duplicates.length) {
      console.error('[ui:tokens] ✗ время задано дважды; редактируй motion.timing в delba.config.ts → delbaFrontend');
      duplicates.forEach((message) => console.error(`  ${message}`));
      process.exit(1);
    }
    files.push(generatedFile);
  }

  const styles = files.map((file) => stripComments(fs.readFileSync(file, 'utf8'))).join('\n');
  const declared = new Set([...styles.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1]));

  const hint = (name) => {
    const old = Object.keys(RENAMED).filter((from) => RENAMED[from] === name && declared.has(from));
    return old.length ? `  · переименуй ${old.join(' / ')} → ${name}` : '';
  };
  const missing = [
    ...[...contract.tokens].filter(([name]) => !declared.has(name)).map(([name, users]) => [name, users]),
    ...[...contract.families].filter(([prefix]) => ![...declared].some((name) => name.startsWith(prefix))).map(([prefix, users]) => [`${prefix}*`, users]),
    ...[...contract.attributes].filter(([attr]) => !styles.includes(`[${attr}`)).map(([attr, users]) => [`[${attr}]`, users]),
  ];
  const total = contract.tokens.size + contract.families.size + contract.attributes.size;

  if (!missing.length) {
    console.log(`[ui:tokens] ✓ договор темы выполнен: ${total} из ${total}`);
    process.exit(0);
  }

  console.warn(`[ui:tokens] ⚠ договор темы: ${total - missing.length} из ${total}; нет:`);
  for (const [name, users] of missing) console.warn(`  ${name.padEnd(28)} ← ${users.join(', ')}${hint(name)}`);
  process.exit(args.includes('--strict') ? 1 : 0);
}
