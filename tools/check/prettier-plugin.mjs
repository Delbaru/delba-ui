import typescript from 'prettier/plugins/typescript';
import estree from 'prettier/plugins/estree';
import { builders, utils } from 'prettier/doc';
import ts from 'typescript';

import { jsxFormatRule } from './rules/jsx-format.mjs';

const baseParser = typescript.parsers.typescript;
const basePrinter = estree.printers.estree;
const { group, hardline, indent, softline } = builders;
const expressionWrappers = new Set([
    'TSAsExpression',
    'TSSatisfiesExpression',
    'TSTypeAssertion',
    'TSNonNullExpression',
    'ParenthesizedExpression',
]);
const configProps = new Set([
    'preset',
    'states',
    'ui',
    'animate',
    'panel',
    'field',
    'layout',
    'style',
    'collapse',
]);
const booleanOperators = new Set(['&&', '||']);
const comparisons = new Set(['==', '!=', '===', '!==', '<', '<=', '>', '>=', 'in', 'instanceof']);

function propertyName(node) {
    return node?.name ?? node?.value;
}

function logical(node) {
    return node?.type === 'LogicalExpression' && booleanOperators.has(node.operator);
}

function unwrap(node) {
    let current = node;
    while (expressionWrappers.has(current?.type)) current = current.expression;
    return current;
}

function simpleResponsiveValue(node) {
  if (!node) return false;
  if (node.type === 'Literal') return !node.regex && !node.bigint;
  if (node.type === 'UnaryExpression') return ['+', '-'].includes(node.operator) && simpleResponsiveValue(node.argument);
  return node.type === 'ArrayExpression' && node.elements.length > 0 && node.elements.every(simpleResponsiveValue);
}

function responsiveTriple(node) {
  return node?.type === 'ArrayExpression' && node.elements.length === 3 && simpleResponsiveValue(node);
}

function authoredObject(path) {
    let child = path.getValue();
    if (child?.type !== 'ObjectExpression' || !child.properties.length) return false;
    for (let level = 0; ; level += 1) {
        const parent = path.getParentNode(level);
        if (!parent) return false;
        if (expressionWrappers.has(parent.type) && parent.expression === child) {
            child = parent;
            continue;
        }
        if (parent.type === 'VariableDeclarator') return parent.init === child && parent.id.type === 'Identifier';
        if (['PropertyDefinition', 'ClassProperty', 'ClassPrivateProperty'].includes(parent.type)) {
            return parent.value === child;
        }
        if (parent.type === 'AssignmentExpression') {
            return parent.right === child && ['Identifier', 'MemberExpression'].includes(parent.left.type);
        }
        if (parent.type === 'JSXAttribute') return configProps.has(propertyName(parent.name));
        if (parent.type === 'Property' && parent.value === child && !parent.method) {
            child = parent;
            continue;
        }
        if (
            parent.type === 'ObjectExpression' ||
            parent.type === 'ArrayExpression' ||
            parent.type === 'SpreadElement' ||
            (parent.type === 'JSXExpressionContainer' && parent.expression === child) ||
            (parent.type === 'ConditionalExpression' && (parent.consequent === child || parent.alternate === child))
        ) {
            child = parent;
            continue;
        }
        // Calls, returns and function/method bodies own their own layout; a named
        // config around a callback does not turn the callback's result into config.
        return false;
    }
}

function booleanValue(node) {
    if (expressionWrappers.has(node?.type)) {
        return node.typeAnnotation?.type === 'TSBooleanKeyword' || booleanValue(node.expression);
    }
    const value = unwrap(node);
    if (!value) return false;
    if (value.type === 'Literal') return typeof value.value === 'boolean';
    if (value.type === 'UnaryExpression') return value.operator === '!';
    if (value.type === 'BinaryExpression') return comparisons.has(value.operator);
    if (value.type === 'CallExpression') return value.callee.type === 'Identifier' && value.callee.name === 'Boolean';
    if (logical(value)) return booleanValue(value.left) && booleanValue(value.right);
    if (value.type === 'ConditionalExpression') return booleanValue(value.consequent) && booleanValue(value.alternate);
    return false;
}

function booleanGuard(path) {
    if (!logical(path.getValue())) return false;
    let child = path.getValue();
    for (let level = 0; ; level += 1) {
        const parent = path.getParentNode(level);
        if (!parent) return false;
        if (
            (expressionWrappers.has(parent.type) && parent.expression === child) ||
            logical(parent) ||
            (parent.type === 'UnaryExpression' && parent.operator === '!') ||
            (parent.type === 'BinaryExpression' && comparisons.has(parent.operator))
        ) {
            child = parent;
            continue;
        }
        if (['IfStatement', 'WhileStatement', 'DoWhileStatement', 'ForStatement', 'ConditionalExpression'].includes(parent.type)) {
            return parent.test === child;
        }
        if (parent.type === 'VariableDeclarator' && parent.init === child) {
            return parent.id.typeAnnotation?.typeAnnotation?.type === 'TSBooleanKeyword' || booleanValue(child);
        }
        if (['PropertyDefinition', 'ClassProperty', 'ClassPrivateProperty'].includes(parent.type) && parent.value === child) {
            return parent.typeAnnotation?.typeAnnotation?.type === 'TSBooleanKeyword' || booleanValue(child);
        }
        return false;
    }
}

function delimiterGroup(native, opening, closing, shouldBreak) {
    const marker = Symbol('authored-layout');
    let found = false;
    utils.traverseDoc(native, (doc) => {
        if (found) return false;
        const parts = doc?.type === 'group' && doc.contents;
        if (Array.isArray(parts) && parts.includes(opening) && parts.includes(closing)) {
            // Keep the native document: comments (including dangling comments),
            // parentheses, comma policy and property/element decoration stay native.
            doc[marker] = true;
            found = true;
            return false;
        }
    });
    return utils.mapDoc(native, (doc) => doc[marker] ? { ...doc, break: shouldBreak } : doc);
}

function operandDocs(path, print, docs) {
    if (logical(path.getValue())) {
        path.call((child) => operandDocs(child, print, docs), 'left');
        path.call((child) => operandDocs(child, print, docs), 'right');
    } else {
        docs.add(print(path));
    }
}

function leadingBreak(doc, protectedDocs) {
    if (doc === ' ' || doc?.type === 'line') return hardline;
    if (!doc || typeof doc !== 'object' || protectedDocs.has(doc)) return doc;
    if (Array.isArray(doc)) {
        const index = doc.findIndex((part) => part !== '');
        return doc.map((part, position) => position === index ? leadingBreak(part, protectedDocs) : part);
    }
    return Object.hasOwn(doc, 'contents') ? { ...doc, contents: leadingBreak(doc.contents, protectedDocs) } : doc;
}

function guardDoc(doc, protectedDocs, operatorAtStart) {
    if (!doc || typeof doc !== 'object' || protectedDocs.has(doc)) return doc;
    if (Array.isArray(doc)) {
        const parts = doc.map((part) => guardDoc(part, protectedDocs, operatorAtStart));
        if (!operatorAtStart) {
            for (let index = 0; index < parts.length - 1; index += 1) {
                if (booleanOperators.has(parts[index])) parts[index + 1] = leadingBreak(parts[index + 1], protectedDocs);
            }
        }
        return parts;
    }
    if (doc.type === 'line' && !doc.hard) return hardline;
    const result = { ...doc };
    for (const key of ['contents', 'parts', 'expandedStates', 'breakContents', 'flatContents']) {
        if (Object.hasOwn(doc, key)) result[key] = guardDoc(doc[key], protectedDocs, operatorAtStart);
    }
    return result;
}

function attachSource(node, source, seen = new WeakSet()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  if (node.type === 'JSXElement') Object.defineProperty(node, '__jsxSource', { value: source });
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => attachSource(child, source, seen));
    else attachSource(value, source, seen);
  }
}

function hasComment(source, start, end) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, source);
  scanner.setTextPos(start);
  while (scanner.getTextPos() < end) {
    const token = scanner.scan();
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) return true;
  }
  return false;
}

function compactElement(node) {
  const child = node.children?.[0];
  if (node.children?.length !== 1 || child?.type !== 'JSXExpressionContainer') return undefined;
  const expression = child.expression?.type === 'ChainExpression' ? child.expression.expression : child.expression;
  if (!['Identifier', 'MemberExpression'].includes(expression?.type)) return undefined;
  const source = node.__jsxSource;
  const [start, end] = node.range ?? [];
  if (!source || start == null || end == null || hasComment(source, start, end)) return undefined;
  return true;
}

export const parsers = {
  typescript: {
    ...baseParser,
    preprocess(text, options) {
      const prepared = baseParser.preprocess ? baseParser.preprocess(text, options) : text;
      return /\.tsx$/i.test(options.filepath ?? '')
        ? jsxFormatRule.fix(prepared, options.filepath, { printWidth: options.printWidth, tabWidth: options.tabWidth })
        : prepared;
    },
    async parse(text, options) {
      const parsed = await baseParser.parse(text, options);
      attachSource(parsed.ast ?? parsed, text);
      return parsed;
    },
  },
};

export const printers = {
  estree: {
    ...basePrinter,
    print(path, options, print) {
      const node = path.getValue();
      if (responsiveTriple(node)) {
        // Relax only native array-of-arrays shouldBreak. Width and comments still
        // decide whether the literal tuple can stay flat in its final indentation.
        return delimiterGroup(basePrinter.print(path, options, print), '[', ']', false);
      }
      if (authoredObject(path)) {
        return delimiterGroup(basePrinter.print(path, options, print), '{', '}', true);
      }
      if (booleanGuard(path)) {
        const protectedDocs = new Set();
        operandDocs(path, print, protectedDocs);
        // Break only the logical shell. Native operands retain their own groups,
        // comments and parentheses; calls/JSX/function bodies are never flattened.
        return guardDoc(basePrinter.print(path, options, print), protectedDocs, options.experimentalOperatorPosition === 'start');
      }
      const compact = node?.type === 'JSXElement' && compactElement(node);
      if (compact) {
        const opening = path.call(print, 'openingElement');
        const closing = path.call(print, 'closingElement');
        const content = group([
          opening,
          indent([softline, '{', utils.removeLines(path.call(print, 'children', 0, 'expression')), '}']),
          softline,
          closing,
        ]);
        // Keep native parentheses/indentation around conditional JSX. Only replace
        // its content group; softlines measure the final document, not source columns.
        const native = basePrinter.print(path, options, print);
        const compactContent = Symbol('compactContent');
        utils.traverseDoc(native, (doc) => {
          const parts = doc.type === 'group' && doc.contents;
          if (Array.isArray(parts) && parts[0] === opening && parts.at(-1) === closing) doc[compactContent] = true;
        });
        return utils.mapDoc(native, (doc) => doc[compactContent] ? content : doc);
      }
      return basePrinter.print(path, options, print);
    },
  },
};
