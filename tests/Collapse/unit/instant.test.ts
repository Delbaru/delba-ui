import assert from 'node:assert/strict';
import test from 'node:test';
import { animateCollapse } from '../../../src/core/base/collapse';

test('instant collapse cancels its earlier motion without measuring or animating another owner', async () => {
    let cancelled = 0;
    const owned = { id: 'ui-collapse', cancel() { cancelled++; } } as Animation;
    const foreign = { id: 'other-motion', cancel() { throw new Error('foreign cancellation'); } } as Animation;
    const wrap = { getAnimations: () => [owned, foreign] } as unknown as HTMLElement;
    const inner = { getAnimations: () => [] } as unknown as HTMLElement;
    const transition = animateCollapse({ wrap, inner, content: null }, {
        axis: 'row',
        open: false,
        sizeOnInner: false,
        fade: false,
        animated: false,
    });
    assert.equal(cancelled, 1);
    assert.equal((await transition.finished).status, 'finished');
});
