/**
 * Сборщик значений утилит: разбирает исходники компилятором TypeScript (только синтаксис, без
 * проверки типов) и находит, какие значения каких пропов реально встречаются в коде.
 *
 * Что он видит:
 *   • литерал в пропе: `gap={[8, 0, 0]}`, `bg='var(--primary)'`, условие `a ? 8 : 16`;
 *   • константу и её поле: `w={[PANEL_WIDTH, null, null]}`, `w={COLUMNS.group}`, импорт из соседнего файла;
 *   • арифметику на литералах: `PANEL / 2`, `JOINT + 32`;
 *   • проброс пропа компонентом: `Checkbox` отдаёт свой `size` в `w`/`h` своего `Flex` — значит
 *     `<Checkbox size={20}>` рождает `w_20`/`h_20` без ручных списков алиасов;
 *   • поле объекта с именем утилиты (`{ p: [16, 32] }` в конфигах и пресетах).
 *
 * Значение, которое сразу уходит в проп как есть, даёт РОВНО те классы, что выдаст рантайм. Значение
 * без известного брейкпоинта (поле конфига, проброс с преобразованием) — базу и все брейкпоинты.
 */

import ts from 'typescript';

import { BOX_LAYOUT_KEYS } from '../../src/core/layout/box';
import { isPresetVisualProperty } from '../../src/core/Preset/PresetPlan';
import { PRESET_STATES } from '../../src/core/Preset/Preset.config';

import { entryKey, type UtilityEntry } from '../../src/core/utilities/keys';
import { resolveUtility, type Utility } from '../../src/core/utilities/registry';
import { domainRules, exactRules, looseRules, type UtilityRule } from '../../src/core/utilities/rules';
import type { Responsive } from '../../src/core/base/responsive';

export interface Source {
  readonly file: string;
  readonly text: string;
}

export interface ExtractOptions {
  /** Host source ownership for static authored-geometry validation; computed runtime measurements are never quantized. */
  readonly authoredRoot?: string;
  readonly implementationRoot?: string;

  /** Значения из словарей, которые на вызовах пишутся ИМЕНЕМ (`radius='md'`): `{ r: [8, 12, 16] }`. */
  readonly seeds?: Readonly<Record<string, readonly UtilityEntry[]>>;
  /** Варианты типографики проекта (`typography` в delba.config.ts → delbaFrontend); не заданы — прежний набор кита. */
  readonly typography?: readonly string[];
  /** Путь модуля импорта → файл (относительные пути и алиасы проекта). */
  readonly resolveModule?: (fromFile: string, specifier: string) => string | undefined;
}

// ── Значения ────────────────────────────────────────────────────────────────

const UNKNOWN = Symbol('unknown');
const MATERIALIZED = Symbol('materialized');
type Value = number | string | boolean | null | undefined | typeof UNKNOWN | ObjectRef | MaterializedRef | Value[];
interface ObjectRef {
  readonly object: ts.ObjectLiteralExpression;
  readonly facts: FileFacts;
}
interface MaterializedRef {
  readonly [MATERIALIZED]: Readonly<Record<string, unknown>>;
}

const MAX_VARIANTS = 32;
const MAX_DEPTH = 8;
/** Ключ данных с бо́льшим набором значений — не токен дизайна, а данные (`width` картинки, `id`): не берём. */
const DATA_KEY_LIMIT = 16;

const isObjectRef = (value: Value): value is ObjectRef =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && 'object' in value && 'facts' in value;
const isMaterializedRef = (value: Value): value is MaterializedRef =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && MATERIALIZED in value;
/** Wrapper parameters receive already evaluated caller data, without losing nested fields. */
const bindingValue = (value: unknown): Value => {
  if (Array.isArray(value)) return value.map(bindingValue);
  if (value !== null && typeof value === 'object') return { [MATERIALIZED]: value as Readonly<Record<string, unknown>> };
  return value === UNKNOWN || value === null || value === undefined || typeof value === 'string'
    || typeof value === 'number' || typeof value === 'boolean' ? value : UNKNOWN;
};

function product(lists: Value[][]): Value[][] {
  let out: Value[][] = [[]];
  for (const list of lists) {
    const next: Value[][] = [];
    for (const prefix of out) for (const item of list) if (next.length < MAX_VARIANTS) next.push([...prefix, item]);
    out = next;
  }
  return out;
}

// ── Факты файла ─────────────────────────────────────────────────────────────

interface Forward {
  readonly param: string;
  /** Проп тега (`tag` задан) или утилита объекта/построителя (`tag === null`). */
  readonly to: string;
  readonly tag: string | null;
  readonly direct: boolean;
}

interface Usage {
  readonly tag: string | null;
  readonly prop: string;
  readonly expr: ts.Expression;
  readonly facts: FileFacts;
}

interface FileFacts {
  readonly file: string;
  readonly sf: ts.SourceFile;
  readonly consts: Map<string, ts.Expression[]>;
  /** Only module-level consts may identify a component alias; value evaluation has wider scope. */
  readonly componentAliases: Map<string, ts.Expression>;
  readonly moduleBindings: Set<string>;
  readonly imports: Map<string, { readonly specifier: string; readonly name: string }>;
  readonly reexports: { readonly specifier: string; readonly names: Map<string, string> | null }[];
  readonly exports: Map<string, string>;
  readonly components: Map<string, Forward[]>;
  readonly componentFunctions: Map<string, ts.FunctionLikeDeclaration>;
  readonly functions: Map<string, ts.FunctionLikeDeclaration>;
  readonly usages: Usage[];
  /** Ключ данных → куда он уходит: `font_size={item.valueFontSize}` даёт `valueFontSize` → проп `font_size` у `Text`. */
  readonly dataKeys: { readonly key: string; readonly tag: string | null; readonly prop: string }[];
}

const isComponentName = (name: string) => /^[A-Z]/.test(name);

function unwrap(expr: ts.Expression): ts.Expression {
  let node = expr;
  while (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isTypeAssertionExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}

function propName(name: ts.PropertyName | ts.JsxAttributeName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  if (ts.isJsxNamespacedName(name)) return undefined;
  return undefined;
}

function tagName(node: ts.JsxOpeningLikeElement): string {
  return node.tagName.getText();
}

/** Функция компонента: объявление, стрелка, `forwardRef(function …)`, `memo(…)`. */
function componentFunction(expr: ts.Expression | undefined): ts.FunctionLikeDeclaration | undefined {
  if (!expr) return undefined;
  const node = unwrap(expr);
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return node;
  if (ts.isCallExpression(node)) return componentFunction(node.arguments[0]);
  return undefined;
}

/** A declarative component reference, without evaluating calls or computed properties. */
function componentReference(expression: ts.Expression): string | undefined {
  const node = unwrap(expression);
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) {
    const parent = componentReference(node.expression);
    return parent ? parent + '.' + node.name.text : undefined;
  }
  return undefined;
}

/** Импортированный адаптер ядра, включая локальное имя импорта. */
function coreHelper(call: ts.CallExpression, facts: FileFacts): string | undefined {
  if (!ts.isIdentifier(call.expression)) return undefined;
  const imported = facts.imports.get(call.expression.text);
  return imported && /(?:^|[\/#])core(?:\/layout\/box|\/base\/field-layout)?$/.test(imported.specifier)
    ? imported.name : undefined;
}

/** Параметр-объект компонента: локальное имя или доступ к полю → имя пропа. */
function paramBindings(fn: ts.FunctionLikeDeclaration, facts: FileFacts): Map<string, string> {
  const bindings = new Map<string, string>();
  const first = fn.parameters[0];
  if (!first) return bindings;
  const bind = (pattern: ts.ObjectBindingPattern) => {
    for (const element of pattern.elements) {
      if (element.dotDotDotToken || !ts.isIdentifier(element.name)) continue;
      const prop = element.propertyName ? propName(element.propertyName) : element.name.text;
      if (prop) bindings.set(element.name.text, prop);
    }
  };
  if (ts.isObjectBindingPattern(first.name)) bind(first.name);
  if (!ts.isIdentifier(first.name) || !fn.body) return bindings;

  // Известные адаптеры ядра сохраняют имена пропсов. Произвольные вызовы непрозрачны.
  const objects = new Set([first.name.text]);
  const isPropsObject = (expr: ts.Expression): boolean => {
    const node = unwrap(expr);
    return ts.isIdentifier(node) && objects.has(node.text);
  };
  const scan = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isVariableDeclaration(node) && node.initializer) {
      const init = unwrap(node.initializer);
      if (ts.isIdentifier(node.name) && isPropsObject(init)) objects.add(node.name.text);
      if (ts.isObjectBindingPattern(node.name) && isPropsObject(init)) bind(node.name);
      if (ts.isCallExpression(init)) {
        const argument = init.arguments[0];
        const helper = coreHelper(init, facts);
        if (helper === 'splitBoxLayout' && argument && isPropsObject(argument) && ts.isObjectBindingPattern(node.name)) {
          for (const element of node.name.elements) {
            const key = element.propertyName ? propName(element.propertyName) : element.name.getText();
            if ((key === 'box' || key === 'rest') && ts.isIdentifier(element.name)) objects.add(element.name.text);
          }
        }
      }
    }
    if (ts.isPropertyAccessExpression(node) && isPropsObject(node.expression)) bindings.set(node.getText(), node.name.text);
    ts.forEachChild(node, scan);
  };
  scan(fn.body);
  return bindings;
}

function collectFacts(source: Source): FileFacts {
  const kind = source.file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(source.file, source.text, ts.ScriptTarget.Latest, true, kind);
  const facts: FileFacts = { file: source.file, sf, consts: new Map(), componentAliases: new Map(), moduleBindings: new Set(), imports: new Map(), reexports: [], exports: new Map(), components: new Map(), componentFunctions: new Map(), functions: new Map(), usages: [], dataKeys: [] };

  const bind = (name: ts.BindingName): void => {
    if (ts.isIdentifier(name)) facts.moduleBindings.add(name.text);
    else for (const element of name.elements) if (ts.isBindingElement(element)) bind(element.name);
  };
  for (const statement of sf.statements) {
    if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) {
      bind(declaration.name);
      if ((statement.declarationList.flags & ts.NodeFlags.Const) && ts.isIdentifier(declaration.name) && declaration.initializer)
        facts.componentAliases.set(declaration.name.text, declaration.initializer);
    }
    if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement)
        || ts.isImportEqualsDeclaration(statement)) && statement.name) facts.moduleBindings.add(statement.name.text);
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      if (statement.importClause.name) facts.moduleBindings.add(statement.importClause.name.text);
      const bindings = statement.importClause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) facts.moduleBindings.add(bindings.name.text);
      if (bindings && ts.isNamedImports(bindings)) for (const element of bindings.elements) facts.moduleBindings.add(element.name.text);
    }
  }

  const visit = (node: ts.Node, jsxTag: string | null) => {
    if (ts.isFunctionDeclaration(node) && node.name) facts.functions.set(node.name.text, node);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const list = facts.consts.get(node.name.text) ?? [];
      list.push(node.initializer);
      facts.consts.set(node.name.text, list);
      const fn = componentFunction(node.initializer);
      if (fn) facts.functions.set(node.name.text, fn);
    }

    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
      for (const element of node.importClause.namedBindings.elements) {
        facts.imports.set(element.name.text, { specifier: node.moduleSpecifier.text, name: (element.propertyName ?? element.name).text });
      }
    }

    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const names = node.exportClause && ts.isNamedExports(node.exportClause) ? new Map(node.exportClause.elements.map((e) => [e.name.text, (e.propertyName ?? e.name).text])) : null;
      facts.reexports.push({ specifier: node.moduleSpecifier.text, names });
    }

    if (ts.isExportDeclaration(node) && !node.moduleSpecifier && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const element of node.exportClause.elements) facts.exports.set(element.name.text, (element.propertyName ?? element.name).text);
    }

    if (ts.isJsxAttribute(node)) {
      const prop = propName(node.name);
      const init = node.initializer;
      const expr = init && ts.isJsxExpression(init) ? init.expression : init && ts.isStringLiteral(init) ? init : undefined;
      if (prop && expr) facts.usages.push({ tag: jsxTag, prop, expr, facts });
    }

    if (ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(node.parent)) {
      const prop = propName(node.name);
      if (prop) facts.usages.push({ tag: null, prop, expr: node.initializer, facts });
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === BUILDER_METHOD) {
      const [prefix, value] = node.arguments;
      const utility = prefix && ts.isStringLiteral(prefix) ? resolveUtility(prefix.text) : undefined;
      if (utility && value) facts.usages.push({ tag: BUILDER_TAG, prop: utility.name, expr: value, facts });
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = tagName(node);
      node.attributes.forEachChild((child) => visit(child, tag));
      return;
    }

    ts.forEachChild(node, (child) => visit(child, jsxTag));
  };

  visit(sf, null);
  collectDataKeys(facts);
  collectComponents(facts);
  return facts;
}

/** Вызов построителя классов (`c.value('gap', 8)`): значение уходит в утилиту как есть. */
const BUILDER_TAG = '#builder';

/**
 * Ключи данных в значении пропа утилиты: поле объекта (`x.valueFontSize`, `x['gap']`) и разобранное
 * имя (`({ valueFontSize }) =>`). Такой ключ в ЛЮБОМ объекте проекта отдаёт свои значения той же утилите.
 */
function collectDataKeys(facts: FileFacts): void {
  const bindings = new Map<string, string>();
  const scan = (node: ts.Node) => {
    if (ts.isBindingElement(node) && ts.isIdentifier(node.name) && !node.dotDotDotToken) {
      const key = node.propertyName ? propName(node.propertyName) : node.name.text;
      if (key) bindings.set(node.name.text, key);
    }
    ts.forEachChild(node, scan);
  };
  scan(facts.sf);

  // Только ИСТОЧНИК значения: последнее поле цепочки и ветки условия, а не аргументы вызовов и не
  // промежуточные поля пути (`s.axes.gap` даёт `gap`, но не `axes`).
  const sourceKeys = (expr: ts.Expression, keys: Set<string>): void => {
    const node = unwrap(expr);
    if (ts.isPropertyAccessExpression(node)) keys.add(node.name.text);
    else if (ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)) keys.add(node.argumentExpression.text);
    else if (ts.isIdentifier(node)) {
      const key = bindings.get(node.text);
      if (key) keys.add(key);
    } else if (ts.isConditionalExpression(node)) {
      sourceKeys(node.whenTrue, keys);
      sourceKeys(node.whenFalse, keys);
    } else if (ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
      sourceKeys(node.left, keys);
      sourceKeys(node.right, keys);
    } else if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) if (!ts.isSpreadElement(element)) sourceKeys(element, keys);
    }
  };

  for (const usage of facts.usages) {
    if (usage.tag === null && !resolveUtility(usage.prop)) continue;
    const keys = new Set<string>();
    sourceKeys(usage.expr, keys);
    keys.delete('length');
    for (const key of keys) facts.dataKeys.push({ key, tag: usage.tag, prop: usage.prop });
  }
}

// ── Проброс пропов компонентом ──────────────────────────────────────────────

const BUILDER_METHOD = 'value';

function collectComponents(facts: FileFacts): void {
  const register = (name: string, fn: ts.FunctionLikeDeclaration) => {
    facts.componentFunctions.set(name, fn);
    const params = paramBindings(fn, facts);
    if (!params.size || !fn.body) return;
    const forwards = facts.components.get(name) ?? [];
    facts.components.set(name, forwards);

    const localConsts = new Map<string, ts.Expression>();
    const scan = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) localConsts.set(node.name.text, node.initializer);
      ts.forEachChild(node, scan);
    };
    scan(fn.body);

    const refs = (expr: ts.Expression, target: string): Set<string> => {
      const found = new Set<string>();
      const seen = new Set<ts.Node>();
      const walk = (node: ts.Node, depth: number): void => {
        if (depth > MAX_DEPTH || seen.has(node)) return;
        seen.add(node);
        // A condition selects a value; its own data is never emitted as that value.
        if (ts.isConditionalExpression(node)) {
          walk(node.whenTrue, depth + 1);
          walk(node.whenFalse, depth + 1);
          return;
        }
        if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
          walk(node.right, depth + 1);
          return;
        }
        // A lookup key selects a preset, unlike the object/array supplying its values.
        if (ts.isElementAccessExpression(node)) {
          walk(node.expression, depth + 1);
          return;
        }
        if (ts.isPropertyAccessExpression(node)) {
          const param = params.get(node.getText());
          if (param) { found.add(param); return; }
          const base = unwrap(node.expression);
          const init = ts.isIdentifier(base) ? localConsts.get(base.text) : undefined;
          const object = init ? unwrap(init) : undefined;
          if (object && ts.isObjectLiteralExpression(object)) {
            const property = object.properties.find((p) => p.name && propName(p.name) === node.name.text);
            if (property && ts.isPropertyAssignment(property)) walk(property.initializer, depth + 1);
            else if (property && ts.isShorthandPropertyAssignment(property)) walk(property.name, depth + 1);
            return;
          }
          walk(node.expression, depth + 1);
          return;
        }
        if (ts.isIdentifier(node)) {
          const param = params.get(node.text);
          if (param) found.add(param);
          const init = localConsts.get(node.text);
          if (!init) return;
          // Результат вызова непрозрачен: из его аргументов берём только одноимённый проп.
          if (ts.isCallExpression(unwrap(init))) {
            for (const [local, prop] of params) if (prop === target && local) found.add(prop);
            return;
          }
          walk(init, depth + 1);
          return;
        }
        ts.forEachChild(node, (child) => walk(child, depth + 1));
      };
      walk(expr, 0);
      return found;
    };

    const isDirect = (expr: ts.Expression): string | null => {
      const node = unwrap(expr);
      if (ts.isIdentifier(node)) return params.get(node.text) ?? null;
      if (ts.isPropertyAccessExpression(node)) return params.get(node.getText()) ?? null;
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) return isDirect(node.left);
      return null;
    };

    const add = (expr: ts.Expression, to: string, tag: string | null) => {
      const direct = isDirect(expr);
      for (const param of refs(expr, to)) forwards.push({ param, to, tag, direct: direct === param });
    };

    const walkBody = (node: ts.Node, jsxTag: string | null): void => {
      // Общий стилизатор поля применяет коробку напрямую, даже если p также проброшен в helper pl.
      if (ts.isCallExpression(node) && coreHelper(node, facts) === 'fieldLayoutClasses') {
        for (const prop of [...BOX_LAYOUT_KEYS, 'color', 'placeholder_color']) {
          if (prop !== 'grow' && prop !== 'shrink' && prop !== 'ratio') forwards.push({ param: prop, to: prop, tag: null, direct: true });
        }
      }
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = tagName(node);
        for (const attr of node.attributes.properties) {
          if (!ts.isJsxAttribute(attr)) continue;
          const prop = propName(attr.name);
          const init = attr.initializer;
          if (prop && init && ts.isJsxExpression(init) && init.expression) add(init.expression, prop, tag);
        }
      } else if (ts.isPropertyAssignment(node)) {
        const prop = propName(node.name);
        if (prop) add(node.initializer, prop, null);
      } else if (ts.isShorthandPropertyAssignment(node)) {
        add(node.name, node.name.text, null);
      } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === BUILDER_METHOD) {
        const [prefix, value] = node.arguments;
        const utility = prefix && ts.isStringLiteral(prefix) ? resolveUtility(prefix.text) : undefined;
        if (utility && value) add(value, utility.name, null);
      }
      ts.forEachChild(node, (child) => walkBody(child, jsxTag));
    };
    walkBody(fn.body, null);
  };

  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name && isComponentName(node.name.text)) register(node.name.text, node);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && isComponentName(node.name.text)) {
      const fn = componentFunction(node.initializer);
      if (fn) register(node.name.text, fn);
    }
    ts.forEachChild(node, visit);
  };
  visit(facts.sf);
}

// ── Вычисление выражений ────────────────────────────────────────────────────

const BOOLEAN_ENVIRONMENT = '\0preset-boolean-environment';
const predicatePrinter = ts.createPrinter({ removeComments: true });
function predicateKey(expression: ts.Expression, facts: FileFacts): string {
  let scope: ts.Node | undefined = expression.parent;
  while (scope && !ts.isFunctionLike(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
  return '\0predicate:' + facts.file + ':' + (scope?.pos ?? 0) + ':' +
    predicatePrinter.printNode(ts.EmitHint.Expression, unwrap(expression), facts.sf);
}

class Evaluator {
  private readonly byFile = new Map<string, FileFacts>();

  constructor(files: readonly FileFacts[], private readonly resolveModule?: ExtractOptions['resolveModule']) {
    for (const facts of files) this.byFile.set(facts.file, facts);
  }

  evaluate(expr: ts.Expression, facts: FileFacts, depth = 0, seen = new Set<ts.Node>(), bindings?: ReadonlyMap<string, Value[]>): Value[] {
    if (depth > MAX_DEPTH || seen.has(expr)) return [UNKNOWN];
    const node = unwrap(expr);
    if (bindings?.has(BOOLEAN_ENVIRONMENT)) {
      const assumed = bindings.get(predicateKey(node, facts));
      if (assumed) return assumed;
    }
    const next = new Set(seen).add(expr);
    const again = (child: ts.Expression, at = facts) => this.evaluate(child, at, depth + 1, next, at === facts ? bindings : undefined);
    if (ts.isArrayLiteralExpression(node) || ts.isTemplateExpression(node)) {
      const correlated = this.correlated(node, facts, depth, next, bindings);
      if (correlated === null) return [UNKNOWN];
      if (correlated) return correlated.flatMap(environment => this.evaluate(expr, facts, depth, seen, environment));
    }

    if (ts.isNumericLiteral(node)) return [Number(node.text)];
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
    if (ts.isTemplateExpression(node)) {
      let parts: Value[] = [node.head.text];
      for (const span of node.templateSpans) {
        parts = product([parts, again(span.expression)]).map(([head, part]) =>
          typeof head === 'string' && (typeof part === 'string' || typeof part === 'number') ? `${head}${part}${span.literal.text}` : UNKNOWN,
        );
      }
      return parts.slice(0, MAX_VARIANTS);
    }
    if (node.kind === ts.SyntaxKind.NullKeyword) return [null];
    if (node.kind === ts.SyntaxKind.TrueKeyword) return [true];
    if (node.kind === ts.SyntaxKind.FalseKeyword) return [false];
    if (ts.isIdentifier(node) && node.text === 'undefined') return [undefined];
    if (ts.isPrefixUnaryExpression(node)) {
      if (node.operator === ts.SyntaxKind.ExclamationToken)
        return again(node.operand).map(value => value === UNKNOWN ? UNKNOWN : !value);
      if (node.operator === ts.SyntaxKind.MinusToken || node.operator === ts.SyntaxKind.PlusToken)
        return again(node.operand).map((v) => (typeof v === 'number' ? (node.operator === ts.SyntaxKind.MinusToken ? -v : v) : UNKNOWN));
    }
    if (ts.isArrayLiteralExpression(node)) {
      const lists: Value[][] = node.elements.map((element) => (ts.isSpreadElement(element) ? [UNKNOWN] : again(element)));
      return product(lists);
    }
    if (ts.isObjectLiteralExpression(node)) return [{ object: node, facts }];
    if (ts.isConditionalExpression(node)) {
      const conditions = again(node.condition);
      const unknown = conditions.includes(UNKNOWN);
      return [...(unknown || conditions.some(Boolean) ? again(node.whenTrue) : []),
        ...(unknown || conditions.some(value => !value) ? again(node.whenFalse) : [])].slice(0, MAX_VARIANTS);
    }
    if (ts.isBinaryExpression(node)) return this.binary(node, again);
    if (ts.isIdentifier(node)) return bindings?.get(node.text) ?? this.identifier(node.text, facts, depth, next, bindings);
    if (ts.isPropertyAccessExpression(node)) return this.member(again(node.expression), node.name.text, depth, next);
    if (ts.isElementAccessExpression(node)) {
      const keys = again(node.argumentExpression);
      const objects = again(node.expression);
      if (keys.every((k) => typeof k === 'string' || typeof k === 'number')) return keys.flatMap((k) => this.member(objects, String(k), depth, next));
      return objects.flatMap((o) => isObjectRef(o) ? this.allMembers(o, depth, next) : Array.isArray(o) ? o : [UNKNOWN]);
    }
    return [UNKNOWN];
  }

  /** Share truth assignments across a complete surface. Opaque predicates are
   * only used to choose authored branches; no application expression executes.
   * Const aliases resolve to the same scoped predicate, including direct reuse. */
  booleanBindings(expressions: readonly ts.Expression[], facts: FileFacts,
      bindings?: ReadonlyMap<string, Value[]>): Map<string, Value[]>[] | null | undefined {
    const leaves = new Set<string>();
    const controls = new Set<ts.Node>();
    const visited = new Set<ts.Node>();
    const condition = (expression: ts.Expression, depth = 0): void => {
      if (depth > MAX_DEPTH) { leaves.add(predicateKey(expression, facts)); return; }
      const node = unwrap(expression);
      if (controls.has(node)) return;
      controls.add(node);
      const values = this.evaluate(node, facts, 0, new Set(), bindings);
      if (!values.includes(UNKNOWN) &&
          (values.every(Boolean) || values.every(value => !value))) return;
      if (ts.isIdentifier(node) && !bindings?.has(node.text)) {
        const initializers = facts.consts.get(node.text);
        if (initializers?.length === 1) { condition(initializers[0]!, depth + 1); return; }
      }
      if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
        condition(node.operand, depth + 1); return;
      }
      if (ts.isBinaryExpression(node) &&
          (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
        condition(node.left, depth + 1); condition(node.right, depth + 1); return;
      }
      if (ts.isConditionalExpression(node)) {
        condition(node.condition, depth + 1);
        condition(node.whenTrue, depth + 1); condition(node.whenFalse, depth + 1); return;
      }
      leaves.add(predicateKey(node, facts));
    };
    const visit = (expression: ts.Expression, depth = 0): void => {
      if (depth > MAX_DEPTH) return;
      const node = unwrap(expression);
      if (visited.has(node)) return;
      visited.add(node);
      if (ts.isIdentifier(node)) {
        const initializers = facts.consts.get(node.text);
        if (initializers?.length === 1 && !bindings?.has(node.text)) visit(initializers[0]!, depth + 1);
        return;
      }
      if (ts.isConditionalExpression(node)) {
        condition(node.condition);
        visit(node.whenTrue, depth + 1); visit(node.whenFalse, depth + 1); return;
      }
      if (ts.isBinaryExpression(node) &&
          (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
        condition(node.left); visit(node.right, depth + 1); return;
      }
      if (ts.isFunctionLike(node)) return;
      ts.forEachChild(node, child => {
        if (ts.isExpression(child)) visit(child, depth + 1);
        else if (ts.isPropertyAssignment(child)) visit(child.initializer, depth + 1);
        else if (ts.isShorthandPropertyAssignment(child)) visit(child.name, depth + 1);
        else if (ts.isTemplateSpan(child)) visit(child.expression, depth + 1);
      });
    };
    for (const expression of expressions) visit(expression);
    if (!leaves.size) return undefined;
    // Check the whole dimension count before allocating even the first product.
    if (leaves.size > Math.floor(Math.log2(MAX_VARIANTS))) return null;
    let environments = [new Map(bindings)];
    for (const key of leaves) {
      environments = environments.flatMap(environment => [false, true].map(value => {
        const branch = new Map(environment);
        branch.set(BOOLEAN_ENVIRONMENT, [true]);
        branch.set(key, [value]);
        return branch;
      }));
    }
    return environments;
  }

  private correlated(node: ts.Expression, facts: FileFacts, depth: number, seen: Set<ts.Node>,
      bindings?: ReadonlyMap<string, Value[]>): Map<string, Value[]>[] | null | undefined {
    const references = new Map<string, { count: number; names: Set<string> }>();
    const origin = (name: string, visited = new Set<string>()): string => {
      if (visited.has(name)) return name;
      visited.add(name);
      const init = facts.consts.get(name);
      return init?.length === 1 && ts.isIdentifier(unwrap(init[0]!))
        ? origin((unwrap(init[0]!) as ts.Identifier).text, visited) : name;
    };
    const visit = (child: ts.Node): void => {
      if (ts.isIdentifier(child) && (facts.consts.has(child.text) || bindings?.has(child.text)) &&
          !(ts.isPropertyAccessExpression(child.parent) && child.parent.name === child) &&
          !(ts.isPropertyAssignment(child.parent) && child.parent.name === child)) {
        const key = origin(child.text);
        const reference = references.get(key) ?? { count: 0, names: new Set<string>() };
        reference.count++; reference.names.add(child.text); references.set(key, reference);
      }
      ts.forEachChild(child, visit);
    };
    visit(node);
    let environments: Map<string, Value[]>[] | undefined;
    for (const [name, reference] of references) {
      if (reference.count < 2) continue;
      const values = bindings?.get(name) ?? this.identifier(name, facts, depth + 1, seen, bindings);
      if (values.length < 2 || values.some(hasUnknown)) continue;
      environments ??= [new Map(bindings)];
      if (environments.length * values.length > MAX_VARIANTS) return null;
      environments = environments.flatMap(environment => values.map(value => {
        const branch = new Map(environment);
        branch.set(name, [value]);
        for (const alias of reference.names) branch.set(alias, [value]);
        return branch;
      }));
    }
    return environments;
  }

  private binary(node: ts.BinaryExpression, again: (e: ts.Expression) => Value[]): Value[] {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken) {
      const left = again(node.left);
      const usesFallback = op === ts.SyntaxKind.QuestionQuestionToken
        ? (value: Value) => value === null || value === undefined
        : (value: Value) => !value;
      const retained = left.filter(value => !usesFallback(value));
      return left.some(value => value === UNKNOWN || usesFallback(value))
        ? [...retained, ...again(node.right)].slice(0, MAX_VARIANTS)
        : retained;
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
      const left = again(node.left);
      return [...left.filter(value => value === UNKNOWN || !value),
        ...(left.some(value => value === UNKNOWN || Boolean(value)) ? again(node.right) : [])].slice(0, MAX_VARIANTS);
    }
    if (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken)
      return product([again(node.left), again(node.right)]).map(([a, b]) => a === UNKNOWN || b === UNKNOWN ? UNKNOWN :
        op === ts.SyntaxKind.EqualsEqualsEqualsToken ? a === b : a !== b);
    const math: Partial<Record<ts.SyntaxKind, (a: number, b: number) => number>> = {
      [ts.SyntaxKind.PlusToken]: (a, b) => a + b,
      [ts.SyntaxKind.MinusToken]: (a, b) => a - b,
      [ts.SyntaxKind.AsteriskToken]: (a, b) => a * b,
      [ts.SyntaxKind.SlashToken]: (a, b) => a / b,
    };
    const fn = math[op];
    if (!fn) return [UNKNOWN];
    return product([again(node.left), again(node.right)]).map(([a, b]) => {
      if (typeof a === 'number' && typeof b === 'number') return fn(a, b);
      if (op === ts.SyntaxKind.PlusToken && typeof a === 'string' && typeof b === 'string') return a + b;
      return UNKNOWN;
    });
  }

  private identifier(name: string, facts: FileFacts, depth: number, seen: Set<ts.Node>, bindings?: ReadonlyMap<string, Value[]>): Value[] {
    const local = facts.consts.get(name);
    if (local) return local.flatMap((init) => this.evaluate(init, facts, depth + 1, seen, bindings)).slice(0, MAX_VARIANTS);
    const imported = facts.imports.get(name);
    if (imported) {
      const target = this.exportedConst(facts.file, imported.specifier, imported.name, 0);
      if (target) return target.inits.flatMap((init) => this.evaluate(init, target.facts, depth + 1, seen)).slice(0, MAX_VARIANTS);
    }
    return [UNKNOWN];
  }

  private exportedConst(fromFile: string, specifier: string, name: string, hops: number): { facts: FileFacts; inits: ts.Expression[] } | undefined {
    if (hops > 4) return undefined;
    const file = this.resolveModule?.(fromFile, specifier);
    const facts = file ? this.byFile.get(file) : undefined;
    if (!facts) return undefined;
    const inits = facts.consts.get(name);
    if (inits) return { facts, inits };
    for (const reexport of facts.reexports) {
      if (reexport.names && !reexport.names.has(name)) continue;
      const found = this.exportedConst(facts.file, reexport.specifier, reexport.names?.get(name) ?? name, hops + 1);
      if (found) return found;
    }
    return undefined;
  }

  private member(objects: Value[], name: string, depth: number, seen: Set<ts.Node>): Value[] {
    return objects.flatMap((object) => {
      if (Array.isArray(object)) return /^\d+$/.test(name) && Number(name) < object.length ? [object[Number(name)]!] : [UNKNOWN];
      if (isMaterializedRef(object)) return [bindingValue(Object.hasOwn(object[MATERIALIZED], name) ? object[MATERIALIZED][name] : undefined)];
      if (!isObjectRef(object)) return [UNKNOWN];
      const property = object.object.properties.find((p) => p.name && propName(p.name) === name);
      if (property && ts.isPropertyAssignment(property)) return this.evaluate(property.initializer, object.facts, depth + 1, seen);
      if (property && ts.isShorthandPropertyAssignment(property)) return this.identifier(property.name.text, object.facts, depth + 1, seen);
      return [UNKNOWN];
    });
  }

  private allMembers(object: ObjectRef, depth: number, seen: Set<ts.Node>): Value[] {
    return object.object.properties.flatMap((p) => (ts.isPropertyAssignment(p) ? this.evaluate(p.initializer, object.facts, depth + 1, seen) : [UNKNOWN]));
  }
}

// ── Сборка правил ───────────────────────────────────────────────────────────

const hasUnknown = (value: Value): boolean => value === UNKNOWN || isObjectRef(value) || isMaterializedRef(value) || (Array.isArray(value) && value.some(hasUnknown));

const isEntry = (value: Value): value is number | string => typeof value === 'number' || typeof value === 'string';

/**
 * Значения без брейкпоинта: скаляры и шорткаты кортежа по отдельности. Плоский массив у отступа
 * в поле конфига неоднозначен (`p: [16, 32]` — кортеж брейкпоинтов или «вертикаль, горизонталь»),
 * поэтому печатаются оба прочтения.
 */
function looseEntries(utility: Utility, value: Value): UtilityEntry[] {
  if (isEntry(value)) return [value];
  if (!Array.isArray(value)) return [];
  const flat = value.every(isEntry);
  if (utility.shorthand && flat && value.length === 4) return [value as UtilityEntry];
  const shorthand = utility.shorthand && flat && value.length >= 2 ? [value as UtilityEntry] : [];
  return [
    ...shorthand,
    ...value.flatMap((item) => {
      if (isEntry(item)) return [item];
      if (Array.isArray(item) && utility.shorthand && item.every(isEntry)) return [item as UtilityEntry];
      return [];
    }),
  ];
}

interface Target {
  readonly utility: Utility;
  readonly direct: boolean;
}

export type PresetCandidate = Readonly<{ tiers: readonly string[]; props: Record<string, unknown>; complete?: boolean;
  broadcastAll?: true; broadcastOwner?: string;
  surface?: Readonly<{ preset: Record<string, unknown>; owner: string; target: 'root' | 'field'; nativeOnly: readonly string[] }> }>;

function collectPresetCandidates(files: readonly FileFacts[], evaluate: (usage: Usage) => Value[],
    accept: (candidate: PresetCandidate) => void) {
  const native = new Set<string>(PRESET_STATES);
  const sourceFacts = new Map(files.map(file => [file.sf, file]));
  const presetObjects = new Set<ts.Node>();
  const instanceObjects = new Set<ts.Node>();
  const presetStates = new Set<ts.Node>();
  const instanceStates = new Set<ts.Node>();
  const markStates = (values: Value[], destination: Set<ts.Node>): void => {
    for (const value of values) if (isObjectRef(value) && !destination.has(value.object)) {
      destination.add(value.object);
      for (const property of value.object.properties) if (ts.isSpreadAssignment(property))
        markStates(evaluate({ tag: null, prop: '', expr: property.expression, facts: value.facts }), destination);
    }
  };
  const mark = (values: Value[], destination: Set<ts.Node>): void => {
    for (const value of values) if (isObjectRef(value) && !destination.has(value.object)) {
      destination.add(value.object);
      for (const property of value.object.properties) if (ts.isSpreadAssignment(property))
        mark(evaluate({ tag: null, prop: '', expr: property.expression, facts: value.facts }), destination);
      else if (ts.isPropertyAssignment(property) && propName(property.name) === 'states')
        markStates(evaluate({ tag: null, prop: '', expr: property.initializer, facts: value.facts }),
          destination === presetObjects ? presetStates : instanceStates);
    }
  };
  for (const facts of files) {
    for (const usage of facts.usages) if (usage.prop === 'preset') mark(evaluate(usage), presetObjects);
    else if (usage.prop === 'states' && usage.tag) markStates(evaluate(usage), instanceStates);
    const visit = (node: ts.Node): void => {
      if (ts.isJsxSpreadAttribute(node))
        mark(evaluate({ tag: null, prop: '', expr: node.expression, facts }), instanceObjects);
      ts.forEachChild(node, visit);
    };
    visit(facts.sf);
  }
  const namedPreset = (node: ts.Node): boolean => {
    let current: ts.Node | undefined = node;
    while (current) {
      if (presetObjects.has(current)) return true;
      if (ts.isSatisfiesExpression(current) && ts.isTypeReferenceNode(current.type)) {
        const parts = current.type.typeName.getText().split('.');
        const facts = sourceFacts.get(current.getSourceFile());
        const imported = facts?.imports.get(parts[0]!);
        if ((parts.length === 3 && parts[1] === 'preset' && /^(Map|Style)$/.test(parts[2]!) &&
             imported?.name === 'frontend' && imported.specifier === '@delba/frontend') ||
            (parts.length === 1 && imported && /^(Map|Style)$/.test(imported.name) &&
             /(?:^|\/)core\/Preset$/.test(imported.specifier))) return true;
      }
      if (ts.isVariableDeclaration(current) && ts.isIdentifier(current.name) && /(?:^presets$|Presets$|PRESETS$)/.test(current.name.text)) return true;
      if (ts.isFunctionLike(current)) break;
      current = current.parent;
    }
    return false;
  };
  const tiersFor = (node: ts.Node): readonly string[] => {
    let current: ts.Node | undefined = node;
    let state: string | undefined;
    let explicit = ts.isJsxAttributes(node);
    let defaults = false;
    let roleState = false;
    while (current) {
      if (instanceObjects.has(current)) explicit = true;
      if (presetStates.has(current)) roleState = true;
      if (instanceStates.has(current)) explicit = true;
      if (ts.isPropertyAssignment(current)) {
        const name = propName(current.name);
        if (name === 'defaults') defaults = true;
        if (ts.isObjectLiteralExpression(current.parent)) {
          const container = current.parent.parent;
          if ((ts.isPropertyAssignment(container) && propName(container.name) === 'states') ||
              (ts.isJsxExpression(container) && ts.isJsxAttribute(container.parent) && propName(container.parent.name) === 'states') ||
              presetStates.has(current.parent) || instanceStates.has(current.parent))
            state = name;
        }
      }
      if (ts.isFunctionLike(current)) break;
      current = current.parent;
    }
    if (state && !native.has(state)) return ['base'];
    const role = namedPreset(node) || defaults || roleState;
    const base = state ?? 'base';
    const instance = state ? 'explicit_' + state : 'explicit';
    return role ? explicit ? [base, instance] : [base] : [instance];
  };
  for (const facts of files) {
    const groups = new Map<ts.Node, Record<string, unknown>>();
    for (const usage of facts.usages) {
      if (!isPresetVisualProperty(usage.prop) || usage.tag === BUILDER_TAG) continue;
      if (usage.tag && /^[a-z]/.test(usage.tag)) continue;
      const parent = usage.expr.parent;
      const owner = ts.isPropertyAssignment(parent) && ts.isObjectLiteralExpression(parent.parent)
        ? parent.parent
        : ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)
          ? parent.parent.parent
          : ts.isJsxAttribute(parent) ? parent.parent : undefined;
      if (!owner) continue;
      const values = evaluate(usage);
      // A finite conditional is ready source data too. Keep alternatives as
      // independent vectors rather than inventing a correlated whole group.
      if (values.length > 1) for (const value of values) {
        const tiers = tiersFor(owner);
        if (value !== undefined && !hasUnknown(value)) accept({ tiers, props: { [usage.prop]: value } });
      }
      // The extractor is not a TS executor. Only a single known value enters a
      // group; finite alternatives above remain independent ready vectors.
      if (values.length !== 1 || values[0] === undefined || hasUnknown(values[0])) continue;
      const group = groups.get(owner) ?? Object.create(null) as Record<string, unknown>;
      group[usage.prop] = values[0];
      groups.set(owner, group);
    }
    // Attach native states to their authored preset object so one role class
    // can carry the complete program. Individual state candidates remain
    // useful when only one property is explicitly replaced.
    for (const [node, props] of [...groups]) {
      const owner = node.parent;
      if (!owner || !ts.isPropertyAssignment(owner) || !native.has(propName(owner.name) ?? '')) continue;
      const stateObject = owner.parent;
      const statesProperty = stateObject.parent;
      if (!ts.isObjectLiteralExpression(stateObject) || !statesProperty ||
          !ts.isPropertyAssignment(statesProperty) || propName(statesProperty.name) !== 'states' ||
          !ts.isObjectLiteralExpression(statesProperty.parent)) continue;
      const presetNode = statesProperty.parent;
      const preset = groups.get(presetNode) ?? Object.create(null) as Record<string, unknown>;
      const states = (preset.states ?? {}) as Record<string, unknown>;
      states[propName(owner.name)!] = props;
      preset.states = states;
      groups.set(presetNode, preset);
    }
    for (const [node, props] of groups) {
      const tiers = tiersFor(node);
      accept({ tiers, props, complete: namedPreset(node) });
    }
  }
}

/** One cache per generator instance, not a second compiler. Reuse only
 * file-local AST facts. Cross-file evaluation and resolution are rebuilt so a
 * changed import, wrapper, rename or deletion cannot retain stale rules. */
export function createSourceFactsCache() {
  const entries = new Map<string, { text: string; facts: FileFacts }>();
  return {
    collect(sources: readonly Source[]): FileFacts[] {
      const alive = new Set(sources.map(source => source.file));
      for (const file of entries.keys()) if (!alive.has(file)) entries.delete(file);
      return sources.map(source => {
        const previous = entries.get(source.file);
        if (previous?.text === source.text) return previous.facts;
        const facts = collectFacts(source);
        entries.set(source.file, { text: source.text, facts });
        return facts;
      });
    },
  };
}

export function extractUtilityRules(sources: readonly Source[], options: ExtractOptions = {},
    collectPreset?: (candidate: PresetCandidate) => void,
    cache?: ReturnType<typeof createSourceFactsCache>): UtilityRule[] {
  const files = cache ? cache.collect(sources) : sources.map(collectFacts);
  const evaluator = new Evaluator(files, options.resolveModule);
  // Reuse top-level static evaluations between utility and preset generation.
  const evaluated = new Map<ts.Node, Value[]>();
  const evaluate = (usage: Usage) => {
    const previous = evaluated.get(usage.expr);
    if (previous) return previous;
    const values = evaluator.evaluate(usage.expr, usage.facts);
    if (collectPreset) evaluated.set(usage.expr, values);
    return values;
  };
  if (collectPreset) collectPresetCandidates(files, evaluate, collectPreset);

  const byFile = new Map(files.map((facts) => [facts.file.replace(/\\/g, '/'), facts]));
  const componentNames = new Map<string, FileFacts[]>();
  const functionNames = new Map<string, FileFacts[]>();
  for (const facts of files) {
    for (const name of facts.componentFunctions.keys()) componentNames.set(name, [...(componentNames.get(name) ?? []), facts]);
    for (const name of facts.functions.keys()) functionNames.set(name, [...(functionNames.get(name) ?? []), facts]);
  }
  const moduleFacts = (facts: FileFacts, specifier: string): FileFacts | undefined => {
    const resolved = options.resolveModule?.(facts.file, specifier);
    if (resolved) return byFile.get(resolved.replace(/\\/g, '/'));
    if (!specifier.startsWith('.')) return undefined;
    const parts = facts.file.replace(/\\/g, '/').split('/');
    parts.pop();
    for (const part of specifier.split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.') parts.push(part);
    }
    const base = parts.join('/');
    return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].map((file) => byFile.get(file)).find(Boolean);
  };
  const component = (facts: FileFacts, name: string, seen = new Set<string>()): { facts: FileFacts; name: string } | undefined => {
    const key = `${facts.file}\0${name}`;
    if (seen.has(key)) return undefined;
    const next = new Set(seen).add(key);
    const [base, ...members] = name.split('.');
    const local = facts.exports.get(base!) ?? base!;
    const suffix = members.length ? '.' + members.join('.') : '';
    // Follow declarations, not arbitrary calls or the value evaluator's merged locals.
    // Object.assign preserves its callable first argument and adds statically named members.
    const alias = facts.componentAliases.get(local);
    if (alias && facts.consts.get(local)?.length === 1) {
      const node = unwrap(alias);
      const reference = componentReference(node);
      if (reference) return component(facts, reference + suffix, next);
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
          && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Object'
          && node.expression.name.text === 'assign') {
        if (facts.moduleBindings.has('Object') || node.arguments.length < 2) return undefined;
        const target = componentReference(node.arguments[0]!);
        if (!target || !component(facts, target, next)) return undefined;
        const additions = new Map<string, ts.Expression>();
        for (const argument of node.arguments.slice(1)) {
          const object = unwrap(argument);
          if (!ts.isObjectLiteralExpression(object)) return undefined;
          for (const property of object.properties) {
            if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) return undefined;
            const key = propName(property.name);
            if (key === undefined || key === '__proto__') return undefined;
            additions.set(key, ts.isPropertyAssignment(property) ? property.initializer : property.name);
          }
        }
        if (!members.length) return component(facts, target, next);
        const member = additions.get(members[0]!);
        const memberName = member && componentReference(member);
        return memberName ? component(facts, memberName + (members.length > 1 ? '.' + members.slice(1).join('.') : ''), next) : undefined;
      }
    }
    if (!members.length && facts.componentFunctions.has(local)) return { facts, name: local };
    const imported = facts.imports.get(local);
    if (imported) {
      const target = moduleFacts(facts, imported.specifier);
      if (target) return component(target, imported.name + suffix, next);
      // Package sources may be scanned without a package-aware resolver. Retain the
      // previous named-component fallback, with aliases and without merging collisions.
      const candidates = componentNames.get(imported.name);
      const unique = candidates?.length === 1 ? candidates[0] : undefined;
      return !members.length && unique ? { facts: unique, name: imported.name } : undefined;
    }
    for (const reexport of facts.reexports) {
      const exported = reexport.names ? reexport.names.get(base!) : base;
      if (!exported) continue;
      const target = moduleFacts(facts, reexport.specifier);
      const found = target ? component(target, exported + suffix, next) : undefined;
      if (found) return found;
    }
    return undefined;
  };

  if (collectPreset) {
    type SurfaceData = Record<string, unknown>;
    const mergeChoices = (left: SurfaceData[], name: string, values: unknown[]) =>
      left.length * values.length > MAX_VARIANTS ? left.map(props => ({ ...props, [name]: UNKNOWN })) :
        left.flatMap(props => values.map(value => ({ ...props, [name]: value })));
    const materialize = (value: Value, bindings?: ReadonlyMap<string, Value[]>, depth = 0): unknown[] => {
      if (depth > MAX_DEPTH) return [UNKNOWN];
      if (Array.isArray(value)) {
        let choices: unknown[][] = [[]];
        for (const item of value) {
          const values = materialize(item, bindings, depth + 1);
          if (choices.length * values.length > MAX_VARIANTS) return [UNKNOWN];
          choices = choices.flatMap(items => values.map(entry => [...items, entry]));
        }
        return choices;
      }
      if (isMaterializedRef(value)) return [value[MATERIALIZED]];
      if (!isObjectRef(value)) return [value];
      let choices: SurfaceData[] = [{}];
      for (const property of value.object.properties) {
        if (ts.isSpreadAssignment(property)) {
          const spreads = evaluator.evaluate(property.expression, value.facts, 0, new Set(), bindings)
            .flatMap(entry => materialize(entry, bindings, depth + 1)).filter(entry => entry && typeof entry === 'object' && !Array.isArray(entry));
          if (!spreads.length) return [UNKNOWN];
          if (choices.length * spreads.length > MAX_VARIANTS) return [UNKNOWN];
          choices = choices.flatMap(props => spreads.map(spread => ({ ...props, ...spread as SurfaceData })));
        } else if (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) {
          const name = propName(property.name);
          if (!name) return [UNKNOWN];
          const expr = ts.isPropertyAssignment(property) ? property.initializer : property.name;
          const values = evaluator.evaluate(expr, value.facts, 0, new Set(), bindings)
            .flatMap(entry => materialize(entry, bindings, depth + 1));
          choices = mergeChoices(choices, name, values);
        }
      }
      return choices;
    };
    type NativeContract = { target: 'root' | 'field'; nativeOnly: string[]; defaults: SurfaceData };
    const functionAt = (facts: FileFacts, name: string, seen = new Set<string>()): { facts: FileFacts; fn: ts.FunctionLikeDeclaration } | undefined => {
      const key = facts.file + '\0' + name;
      if (seen.has(key)) return;
      const next = new Set(seen).add(key);
      const local = facts.exports.get(name) ?? name;
      const fn = facts.functions.get(local);
      if (fn) return { facts, fn };
      const imported = facts.imports.get(local);
      if (imported) {
        const target = moduleFacts(facts, imported.specifier);
        if (target) return functionAt(target, imported.name, next);
        const candidates = functionNames.get(imported.name);
        if (candidates?.length === 1) return functionAt(candidates[0]!, imported.name, next);
      }
      for (const reexport of facts.reexports) {
        const exported = reexport.names ? reexport.names.get(name) : name;
        const target = exported ? moduleFacts(facts, reexport.specifier) : undefined;
        const found = target && exported ? functionAt(target, exported, next) : undefined;
        if (found) return found;
      }
      return;
    };
    const contracts = new Map<ts.FunctionLikeDeclaration, NativeContract | null>();
    const nativeContract = (facts: FileFacts, fn: ts.FunctionLikeDeclaration, depth = 0): NativeContract | undefined => {
      const cached = contracts.get(fn);
      if (cached !== undefined) return cached ?? undefined;
      if (depth > MAX_DEPTH || !fn.body || !fn.parameters[0] || !ts.isIdentifier(fn.parameters[0].name)) return;
      contracts.set(fn, null);
      const parameter = fn.parameters[0].name.text;
      let contract: NativeContract | undefined;
      const visit = (node: ts.Node): void => {
        if (contract || (node !== fn.body && ts.isFunctionLike(node))) return;
        if (ts.isCallExpression(node) && node.arguments[0] &&
            ts.isIdentifier(unwrap(node.arguments[0])) && (unwrap(node.arguments[0]) as ts.Identifier).text === parameter) {
          const call = node.expression;
          const imported = ts.isIdentifier(call) ? facts.imports.get(call.text) : undefined;
          const resolver = imported?.name ?? (ts.isIdentifier(call) ? call.text : undefined);
          const presetImport = imported?.name === 'resolve' && /(?:^|\/)core\/Preset(?:\/Preset)?$/.test(imported.specifier);
          const namespace = ts.isPropertyAccessExpression(call) && call.name.text === 'resolve' &&
            ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === 'preset' &&
            ts.isIdentifier(call.expression.expression) ? facts.imports.get(call.expression.expression.text) : undefined;
          const presetNamespace = namespace?.name === 'frontend' && namespace.specifier === '@delba/frontend';
          if (resolver === 'usePresetProps' || presetImport || presetNamespace) {
            const options = node.arguments[1] ? evaluator.evaluate(node.arguments[1], facts).flatMap(value => materialize(value)) : [{}];
            if (options.length !== 1 || !options[0] || typeof options[0] !== 'object' || Array.isArray(options[0])) return;
            const option = options[0] as SurfaceData;
            const defaults = option.defaults;
            if (defaults !== undefined && (!defaults || typeof defaults !== 'object' || Array.isArray(defaults))) return;
            const omitted = option.nativeOnly;
            if (omitted !== undefined && (!Array.isArray(omitted) || !omitted.every(value => typeof value === 'string'))) return;
            contract = { target: option.target === 'field' ? 'field' : 'root', nativeOnly: (omitted ?? []) as string[], defaults: (defaults ?? {}) as SurfaceData };
            return;
          }
          const target = ts.isIdentifier(call) ? functionAt(facts, call.text) : undefined;
          if (target) contract = nativeContract(target.facts, target.fn, depth + 1);
        }
        ts.forEachChild(node, visit);
      };
      visit(fn.body);
      if (contract) contracts.set(fn, contract);
      return contract;
    };
    type WrapperSurface = { root: ts.JsxOpeningLikeElement; controls: ReadonlySet<string> };
    const wrappers = new Map<ts.FunctionLikeDeclaration, WrapperSurface | undefined>();
    const wrapperSurface = (facts: FileFacts, fn: ts.FunctionLikeDeclaration): WrapperSurface | undefined => {
      if (wrappers.has(fn)) return wrappers.get(fn);
      // Mark before following references: recursive component graphs stay opaque.
      wrappers.set(fn, undefined);
      if (!fn.body || !fn.parameters[0] || !ts.isObjectBindingPattern(fn.parameters[0].name)) return;
      const roots: ts.JsxOpeningLikeElement[] = [];
      const visit = (node: ts.Node): void => {
        const opening = ts.isJsxElement(node) ? node.openingElement :
          ts.isJsxSelfClosingElement(node) ? node : undefined;
        if (opening) {
          const target = component(facts, tagName(opening));
          const child = target?.facts.componentFunctions.get(target.name);
          if (target && child && (nativeContract(target.facts, child) || wrapperSurface(target.facts, child))) {
            roots.push(opening);
            // Claim the complete JSX element, not just its opening node:
            // a native owner's children are separate surfaces, not siblings.
            return;
          }
        }
        if (ts.isJsxOpeningElement(node)) return;
        if (node !== fn.body && ts.isFunctionLike(node)) return;
        ts.forEachChild(node, visit);
      };
      visit(fn.body);
      if (roots.length !== 1) return;
      const root = roots[0]!;
      const target = component(facts, tagName(root))!;
      const child = target.facts.componentFunctions.get(target.name)!;
      const childControls = wrapperSurface(target.facts, child)?.controls;
      const params = paramBindings(fn, facts);
      const controls = new Set<string>();
      const locals = new Map<string, ts.Expression>();
      const scan = (node: ts.Node): void => {
        if (node !== fn.body && ts.isFunctionLike(node)) return;
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) locals.set(node.name.text, node.initializer);
        ts.forEachChild(node, scan);
      };
      scan(fn.body);
      const visited = new Set<ts.Node>();
      const dependencies = (node: ts.Node): void => {
        if (visited.has(node) || ts.isFunctionLike(node)) return;
        visited.add(node);
        if (ts.isIdentifier(node)) {
          if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) return;
          if (ts.isPropertyAssignment(node.parent) && node.parent.name === node) return;
          const prop = params.get(node.text);
          if (prop) controls.add(prop);
          const initial = locals.get(node.text);
          if (initial) dependencies(initial);
        }
        ts.forEachChild(node, dependencies);
      };
      for (const attribute of root.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) dependencies(attribute.expression);
        else {
          const name = propName(attribute.name);
          if (name && (isPresetVisualProperty(name) || name === 'preset' || name === 'states' || childControls?.has(name)))
            dependencies(attribute.initializer ?? attribute);
        }
      }
      const result = { root, controls };
      wrappers.set(fn, result);
      return result;
    };
    const attributes = (node: ts.JsxOpeningLikeElement, facts: FileFacts, bindings?: ReadonlyMap<string, Value[]>, rest?: { name: string; props: SurfaceData },
        correlated = true): SurfaceData[] => {
      const target = component(facts, tagName(node));
      const fn = target?.facts.componentFunctions.get(target.name);
      const controls = target && fn ? wrapperSurface(target.facts, fn)?.controls : undefined;
      const relevant = (name: string) => isPresetVisualProperty(name) || name === 'preset' || name === 'states' || controls?.has(name);
      if (correlated) {
        const expressions = node.attributes.properties.flatMap(attribute => {
          if (ts.isJsxSpreadAttribute(attribute)) return [];
          const name = propName(attribute.name);
          if (!name || !relevant(name)) return [];
          const init = attribute.initializer;
          return init && ts.isJsxExpression(init) && init.expression ? [init.expression] : [];
        });
        const environments = evaluator.booleanBindings(expressions, facts, bindings);
        if (environments === null) return [];
        if (environments) {
          const surfaces: SurfaceData[] = [];
          for (const environment of environments) {
            const choices = attributes(node, facts, environment, rest, false);
            if (surfaces.length + choices.length > MAX_VARIANTS) return [];
            surfaces.push(...choices);
          }
          return surfaces;
        }
      }
      let choices: SurfaceData[] = [{}];
      let finiteDimensions = 0;
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) {
          if (rest && ts.isIdentifier(attribute.expression) && rest.name === attribute.expression.text) {
            choices = choices.map(props => ({ ...props, ...rest.props }));
          } else {
            const spreads = evaluator.evaluate(attribute.expression, facts, 0, new Set(), bindings)
              .flatMap(value => materialize(value, bindings)).filter(value => value && typeof value === 'object' && !Array.isArray(value));
            if (spreads.length && choices.length * spreads.length <= MAX_VARIANTS)
              choices = choices.flatMap(props => spreads.map(spread => ({ ...props, ...spread as SurfaceData })));
          }
          continue;
        }
        const name = propName(attribute.name);
        if (!name || !relevant(name)) continue;
        const init = attribute.initializer;
        const expr = init && ts.isJsxExpression(init) ? init.expression : init && ts.isStringLiteral(init) ? init : undefined;
        const values = expr ? evaluator.evaluate(expr, facts, 0, new Set(), bindings).flatMap(value => materialize(value, bindings)) : [true];
        if (values.length > 1) finiteDimensions++;
        // Preserve one finite binding family; correlated multi-condition
        // surfaces are handled separately rather than inventing products.
        choices = mergeChoices(choices, name, finiteDimensions > 1 ? [UNKNOWN] : values);
      }
      return choices;
    };
    const specialize = (facts: FileFacts, tag: string, props: SurfaceData, owner: string, depth = 0): void => {
      if (depth > MAX_DEPTH) return;
      const resolved = component(facts, tag);
      const fn = resolved?.facts.componentFunctions.get(resolved.name);
      if (!resolved || !fn?.body) return;
      const native = nativeContract(resolved.facts, fn);
      if (native) {
        const { preset, ...instance } = props;
        if (preset !== undefined && (!preset || typeof preset !== 'object' || Array.isArray(preset))) return;
        collectPreset({ tiers: ['explicit'], props: instance, surface: {
          preset: { ...native.defaults, ...(preset ?? {}) as SurfaceData }, owner, target: native.target, nativeOnly: native.nativeOnly,
        } });
        return;
      }
      const first = fn.parameters[0];
      if (!first || !ts.isObjectBindingPattern(first.name)) return;
      const bindings = new Map<string, Value[]>();
      const rest = { ...props };
      let restName: string | undefined;
      for (const element of first.name.elements) {
        if (!ts.isIdentifier(element.name)) return;
        if (element.dotDotDotToken) { restName = element.name.text; bindings.set(restName, [UNKNOWN]); continue; }
        const name = element.propertyName ? propName(element.propertyName) : element.name.text;
        if (!name) return;
        const value = props[name];
        if (value === UNKNOWN && (isPresetVisualProperty(name) || name === 'preset')) return;
        bindings.set(element.name.text, value === undefined && element.initializer
          ? evaluator.evaluate(element.initializer, resolved.facts) : [bindingValue(value)]);
        delete rest[name];
      }
      const wrapper = wrapperSurface(resolved.facts, fn);
      if (!wrapper) return;
      for (const surface of attributes(wrapper.root, resolved.facts, bindings, restName ? { name: restName, props: rest } : undefined))
        specialize(resolved.facts, tagName(wrapper.root), surface, owner, depth + 1);
    };
    const forwardingObjects = new Map<ts.FunctionLikeDeclaration, Set<string>>();
    const isForwarded = (expression: ts.Expression): boolean => {
      const value = unwrap(expression);
      if (!ts.isIdentifier(value)) return false;
      let scope: ts.Node | undefined = expression.parent;
      while (scope && !ts.isFunctionLike(scope)) scope = scope.parent;
      if (!scope || !ts.isFunctionLike(scope)) return false;
      const fn = scope as ts.FunctionLikeDeclaration;
      let objects = forwardingObjects.get(fn);
      if (!objects) {
        objects = new Set<string>();
        const first = fn.parameters[0]?.name;
        if (first && ts.isIdentifier(first)) objects.add(first.text);
        if (first && ts.isObjectBindingPattern(first)) for (const item of first.elements)
          if (item.dotDotDotToken && ts.isIdentifier(item.name)) objects.add(item.name.text);
        const scan = (node: ts.Node): void => {
          if (node !== fn.body && ts.isFunctionLike(node)) return;
          if (ts.isVariableDeclaration(node) && node.initializer) {
            const initial = unwrap(node.initializer);
            if (ts.isIdentifier(initial) && objects!.has(initial.text)) {
              if (ts.isIdentifier(node.name)) objects!.add(node.name.text);
              else if (ts.isObjectBindingPattern(node.name)) for (const item of node.name.elements)
                if (item.dotDotDotToken && ts.isIdentifier(item.name)) objects!.add(item.name.text);
            }
          }
          ts.forEachChild(node, scan);
        };
        if (fn.body) scan(fn.body);
        forwardingObjects.set(fn, objects);
      }
      return objects.has(value.text);
    };
    for (const facts of files) {
      const visit = (node: ts.Node): void => {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
          const tag = tagName(node);
          if (/^[A-Z]/.test(tag)) {
            const { line } = facts.sf.getLineAndCharacterOfPosition(node.getStart());
            const implementation = options.implementationRoot?.replaceAll('\\', '/');
            if ((!implementation || !facts.file.replaceAll('\\', '/').startsWith(implementation + '/')) &&
                node.attributes.properties.some(attribute => ts.isJsxSpreadAttribute(attribute) &&
                  !isForwarded(attribute.expression) && evaluator.evaluate(attribute.expression, facts).includes(UNKNOWN))) {
              const resolved = component(facts, tag);
              const fn = resolved?.facts.componentFunctions.get(resolved.name);
              if (resolved && fn && (nativeContract(resolved.facts, fn) || wrapperSurface(resolved.facts, fn)))
                collectPreset({ tiers: ['base', 'explicit'], props: {}, broadcastAll: true,
                  broadcastOwner: `${facts.file}:${line + 1}:${tag}` });
            }
            for (const props of attributes(node, facts)) specialize(facts, tag, props, `${facts.file}:${line + 1}:${tag}`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(facts.sf);
    }
  }

  const memo = new Map<string, Target[]>();
  const targetsOf = (facts: FileFacts, tag: string | null, prop: string, depth = 0): Target[] => {
    // Preserve unbound snippet tags only when their component is unambiguous.
    const candidates = tag ? componentNames.get(tag) : undefined;
    const unique = candidates?.length === 1 ? candidates[0] : undefined;
    const resolved = tag ? component(facts, tag) ?? (!facts.imports.has(tag) && unique ? { facts: unique, name: tag } : undefined) : undefined;
    const key = `${resolved?.facts.file ?? facts.file}\0${resolved?.name ?? tag ?? ''}\0${prop}`;
    const cached = memo.get(key);
    if (cached) return cached;
    memo.set(key, []);
    // Строчный тег — элемент DOM или SVG (`div`, `rect`, `motion.div`): классов утилит он не получает.
    if (tag && /^[a-z]/.test(tag)) return [];

    const forwards = tag ? (resolved?.facts.components.get(resolved.name) ?? []).filter((f) => f.param === prop) : [];
    const implementation = resolved?.facts.componentFunctions.get(resolved.name);
    const consumed = resolved && implementation &&
      [...paramBindings(implementation, resolved.facts).values()].includes(prop);
    const out: Target[] = [];
    if (forwards.length && depth < MAX_DEPTH) {
      for (const forward of forwards) {
        if (forward.tag === null) {
          const utility = resolveUtility(forward.to);
          if (utility) out.push({ utility, direct: forward.direct });
          continue;
        }
        for (const inner of targetsOf(resolved?.facts ?? facts, forward.tag, forward.to, depth + 1)) out.push({ utility: inner.utility, direct: forward.direct && inner.direct });
      }
    } else if (!consumed) {
      const utility = resolveUtility(prop);
      if (utility) out.push({ utility, direct: true });
    }

    memo.set(key, out);
    return out;
  };

  const dataKeys = new Map<string, { readonly tag: string | null; readonly prop: string; readonly facts: FileFacts }[]>();
  for (const facts of files) for (const item of facts.dataKeys) dataKeys.set(item.key, [...(dataKeys.get(item.key) ?? []), { ...item, facts }]);
  const dataMemo = new Map<string, Target[]>();
  const dataTargets = (key: string): Target[] => {
    const cached = dataMemo.get(key);
    if (cached) return cached;
    const out = (dataKeys.get(key) ?? []).flatMap(({ tag, prop, facts }) => {
      const utility = resolveUtility(prop);
      const targets = tag === null ? (utility ? [{ utility, direct: false }] : []) : targetsOf(facts, tag, prop);
      return targets.map((target) => ({ utility: target.utility, direct: false }));
    });
    dataMemo.set(key, out);
    return out;
  };

  const rules: UtilityRule[] = [...domainRules(options.typography)];
  const dataEntries = new Map<string, { readonly utility: Utility; readonly entries: Map<string, UtilityEntry> }>();

  for (const facts of files) {
    for (const usage of facts.usages) {
      const own = usage.tag === null ? resolveUtility(usage.prop) : undefined;
      const targets = usage.tag === null ? (own ? [{ utility: own, direct: false }] : []) : targetsOf(facts, usage.tag, usage.prop);
      const live = targets.filter((t) => !t.utility.domain);
      const viaData = usage.tag === null ? dataTargets(usage.prop).filter((t) => !t.utility.domain) : [];
      if (!live.length && !viaData.length) continue;

      const values = evaluate(usage);

      for (const { utility, direct } of live) {
        for (const value of values) {
          if (value === UNKNOWN || value === undefined || value === null || isObjectRef(value)) continue;
          const normalizedFile = facts.file.replaceAll('\\', '/');
          const authoredRoot = options.authoredRoot?.replaceAll('\\', '/');
          const implementationRoot = options.implementationRoot?.replaceAll('\\', '/');
          const componentOwner = usage.tag ? component(facts, usage.tag) : undefined;
          const glyphDetail = componentOwner?.name === 'Icon' &&
            /^(w|h|min_w|max_w|min_h|max_h)$/.test(utility.name);
          const contourDetail = componentOwner?.name === 'GradientBorder' &&
            usage.prop === 'width' && utility.name === 'p';
          if (authoredRoot && normalizedFile.startsWith(`${authoredRoot}/`) &&
              (!implementationRoot || !normalizedFile.startsWith(`${implementationRoot}/`)) &&
              !glyphDetail && !contourDetail &&
              /^(w|h|min_w|max_w|min_h|max_h|p[trbl]?|m[trbl]?|gap|row_gap|column_gap|r|tlr|trr|brr|blr|top|left|right|bottom)$/.test(utility.name)) {
            const checkGrid = (entry: Value): void => {
              if (Array.isArray(entry)) entry.forEach(checkGrid);
              else if (typeof entry === 'number' && Number.isFinite(entry) && entry % 4 !== 0)
                throw new Error(`${facts.file}: ${utility.name}=${entry} must be a multiple of four RPX`);
            };
            checkGrid(value);
          }
          if (direct && !hasUnknown(value)) {
            try {
              rules.push(...exactRules(utility, value as Responsive<UtilityEntry>));
            } catch (error) {
              const { line, character } = facts.sf.getLineAndCharacterOfPosition(usage.expr.getStart(facts.sf));
              throw new Error(
                `${facts.file}:${line + 1}:${character + 1} ${usage.tag}.${usage.prop} → ${utility.name}=${JSON.stringify(value)}: ${error instanceof Error ? error.message : String(error)}`,
                { cause: error },
              );
            }
          } else for (const entry of looseEntries(utility, value)) rules.push(...looseRules(utility, entry));
        }
      }

      for (const { utility } of viaData) {
        const id = `${usage.prop} ${utility.name}`;
        const group = dataEntries.get(id) ?? { utility, entries: new Map<string, UtilityEntry>() };
        dataEntries.set(id, group);
        for (const value of values) {
          if (value === UNKNOWN || value === undefined || value === null || isObjectRef(value)) continue;
          for (const entry of looseEntries(utility, value)) if (utility.declare(entry) !== null) group.entries.set(entryKey(entry), entry);
        }
      }
    }
  }

  for (const group of dataEntries.values()) {
    if (group.entries.size <= DATA_KEY_LIMIT) for (const entry of group.entries.values()) rules.push(...looseRules(group.utility, entry));
  }

  for (const [name, entries] of Object.entries(options.seeds ?? {})) {
    const utility = resolveUtility(name);
    if (!utility) continue;
    for (const entry of entries) rules.push(...looseRules(utility, entry));
  }

  return rules;
}
