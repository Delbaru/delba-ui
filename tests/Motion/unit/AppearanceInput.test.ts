import assert from 'node:assert/strict';
import test from 'node:test';
import { isAppearanceAnimate, resolveAppearanceAnimate, resolveReveal, revealAttrs } from '../../../src/core/reveal/reveal';

test('snake case appearance intent resolves through the existing observer and CSS contract', () => {
    const appearance = { when: 'in_view', effect: 'expand_x', root_margin: '12px 0px', threshold: 0.25 } as const;
    assert.equal(isAppearanceAnimate(appearance), true);
    const resolved = resolveReveal(resolveAppearanceAnimate(appearance));
    assert.ok(resolved);
    assert.equal(resolved.rootMargin, '12px 0px');
    assert.equal(resolved.threshold, 0.25);
    assert.equal(resolved.start, 'view');
    assert.deepEqual(revealAttrs(resolved), { 'data-reveal': 'expand_x' });
    assert.equal(isAppearanceAnimate({ when: 'inView', effect: 'up' }), false);
    assert.equal(isAppearanceAnimate({ when: 'in_view', effect: 'expandX' }), false);
});
