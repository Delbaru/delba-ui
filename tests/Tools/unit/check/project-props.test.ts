import assert from 'node:assert/strict';
import test from 'node:test';
import { constTupleRule } from '../../../../tools/check/rules/project-props.mjs';

test('constant-tuple checks recognize the canonical snake_case visual props', () => {
    for (const prop of ['min_w', 'max_h', 'row_gap', 'column_gap', 'border_color', 'border_width', 'text_align', 'font', 'ratio']) {
        assert.equal(constTupleRule.count(`<Flex ${prop}={VALUE} />`, 'Example.tsx').length, 1, prop);
        assert.equal(constTupleRule.count(`<Flex ${prop}={[VALUE, null, 12]} />`, 'Example.tsx').length, 1, prop);
        assert.deepEqual(constTupleRule.count(`<Flex ${prop}={[12, null, 24]} />`, 'Example.tsx'), []);
    }
});

test('constant-tuple checks leave native DOM and React attributes alone', () => {
    assert.deepEqual(constTupleRule.count('<div style={{ maxWidth: VALUE }} onClick={HANDLER} aria-label={LABEL} />', 'Example.tsx'), []);
});
