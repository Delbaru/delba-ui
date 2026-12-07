import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { hasResponsiveValue, hasResponsiveValueTs, responsiveValueRule } from '../../../../tools/check/eslint/rpx-jsx.mjs';

function expression(source: string) {
    const file = ts.createSourceFile('value.ts', `const value = ${source};`, ts.ScriptTarget.Latest, true);
    const statement = file.statements[0] as ts.VariableStatement;
    return statement.declarationList.declarations[0]!.initializer;
}

test('responsive author rules accept scalar literals, computed values and complete triples', () => {
    for (const source of ['8', '"column"', 'false', 'size', 'flag ? 8 : 16', '[8, null, 16]',
        '[[4, 8], null, [4, 8, 12, 16]]', 'flag ? 8 : [4, null, 12]']) {
        assert.equal(hasResponsiveValueTs(expression(source)), true, source);
    }
    assert.equal(hasResponsiveValue({ type: 'Literal', value: 8 }), true);
    assert.equal(hasResponsiveValue({ type: 'Identifier', name: 'size' }), true);
    assert.equal(hasResponsiveValue(undefined), true, 'a JSX boolean attribute is a scalar');
    assert.equal(hasResponsiveValue({
        type: 'ConditionalExpression',
        consequent: { type: 'Literal', value: 8 },
        alternate: { type: 'ArrayExpression', elements: [8, null, 16].map(value => ({ type: 'Literal', value })) },
    }), true);
});

test('responsive author rules reject short arrays, bare four-side shorthand and missing tuple slots', () => {
    for (const source of ['[]', '[8]', '[4, 8]', '[4, 8, 12, 16]', '[4, undefined, 12]',
        '[4, , 12]', '[...values]', 'flag ? 8 : [4, 8]']) {
        assert.equal(hasResponsiveValueTs(expression(source)), false, source);
    }
    assert.equal(hasResponsiveValue({ type: 'ArrayExpression', elements: [null, null, null] }), false);
    assert.equal(hasResponsiveValue({
        type: 'ArrayExpression',
        elements: [{ type: 'Literal', value: 8 }, { type: 'Identifier', name: 'undefined' },
            { type: 'Literal', value: 16 }],
    }), false);
});

test('typed JSX checks resolve canonical Responsive through an import alias and preserve native arrays', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-responsive-metadata-'));
    try {
        const owner = fileURLToPath(new URL('../../../../src/core/base/responsive.ts', import.meta.url)).replaceAll('\\', '/');
        const file = path.join(root, 'Example.tsx');
        fs.writeFileSync(file, `import type { Responsive as Bands } from '${owner}';
interface Props { max_w?: Bands<number>; values?: readonly number[]; }
declare function Panel(props: Props): unknown;
const invalid = <Panel max_w={[4, 8]} />;
const valid = <Panel max_w={[4, null, 8]} values={[4, 8]} />;
type Responsive<T> = readonly T[];
declare function Native(props: { values: Responsive<number> }): unknown;
const native = <Native values={[4, 8]} />;`);
        const program = ts.createProgram([file], {
            module: ts.ModuleKind.ESNext,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            jsx: ts.JsxEmit.Preserve,
            allowImportingTsExtensions: true,
            strict: true,
            skipLibCheck: true,
        });
        const source = program.getSourceFile(file)!;
        const found = responsiveValueRule.check(source, { checker: program.getTypeChecker() });
        assert.equal(found.length, 1);
        assert.equal(found[0]!.line, 4);
        assert.match(found[0]!.message, /max_w/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});
