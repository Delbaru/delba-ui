import assert from 'node:assert/strict';
import test from 'node:test';
import {
    getBreakpointIndex,
    resolveResponsive,
    resolveResponsiveWithDefaults,
} from '../../../../src/core/base/responsive';
import { fieldHelperPaddingLeft } from '../../../../src/core/base/field-layout';

test('bands use the generated single responsive definition', () => {
    assert.equal(getBreakpointIndex(767), 1);
    assert.equal(getBreakpointIndex(768), 2);
    assert.equal(getBreakpointIndex(1024), 0);
});

test('author tuples are exact, skip null, and never inherit desktop', () => {
    assert.deepEqual(resolveResponsive([16, null, 0]), [16, null, 0]);
    assert.deepEqual(resolveResponsive([null, 16, 20]), [null, 16, 20]);
    for (const invalid of [[24], [24, 12], [], [0, undefined, null], [4, 8, 12, 16]]) {
        assert.throws(() => resolveResponsive(invalid as never), /tuple|three|desktop/);
    }
});

test('authored and computed scalars share one broadcast normalization', () => {
    assert.deepEqual(resolveResponsive(13.25), [13.25, 13.25, 13.25]);
    assert.deepEqual(resolveResponsive('column'), ['column', 'column', 'column']);
    assert.deepEqual(resolveResponsive(false), [false, false, false]);
    assert.deepEqual(resolveResponsive(0), [0, 0, 0]);
    assert.deepEqual(resolveResponsive([[4, 8], null, [12, 16]]), [[4, 8], null, [12, 16]]);
});

test('field helper padding follows the same scalar, nested shorthand and null contract', () => {
    assert.deepEqual(fieldHelperPaddingLeft(8, undefined), [8, 8, 8]);
    assert.deepEqual(fieldHelperPaddingLeft([[4, 8], null, [4, 8, 12, 16]], undefined), [8, null, 16]);
    assert.deepEqual(fieldHelperPaddingLeft([[4], [4, 8, 12], null], undefined), [4, 8, null]);
    assert.deepEqual(fieldHelperPaddingLeft(8, [null, 4, null]), [null, 4, null]);
    assert.throws(() => fieldHelperPaddingLeft([4, 8, 12, 16] as never, undefined), /desktop/);
});

test('null preserves each component default instead of inheriting desktop', () => {
    assert.deepEqual(
        resolveResponsiveWithDefaults([null, 16, null], [24, 8, 12]),
        [24, 16, 12],
    );
    assert.deepEqual(resolveResponsiveWithDefaults(undefined, [24, 8, null]), [24, 8, null]);
    assert.deepEqual(resolveResponsiveWithDefaults(16, [24, 8, null]), [16, 16, 16]);
    assert.throws(() => resolveResponsiveWithDefaults([16] as never, [24, 8, 12]), /desktop/);
});
