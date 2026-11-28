import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { hasResponsiveValue, hasResponsiveValueTs } from '../../../../tools/check/eslint/rpx-jsx.mjs';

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
