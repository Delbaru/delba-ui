import assert from 'node:assert/strict';
import test from 'node:test';
import { cardPosition, spotlight, waitForSurface } from '../../../src/core/WorkspaceLayout/Guide';

const viewport = { width: 800, height: 600 };

test('spotlight clips the measured target and retains the host-provided border shape', () => {
    assert.deepEqual(spotlight(
        { left: -10, top: 20, right: 40, bottom: 60 },
        viewport,
        ['4px', '50%', '4px', '4px'],
        8,
    ), { left: 4, top: 12, width: 44, height: 56, radius: '12px 50% 12px 12px' });
    const square = { left: 20, top: 20, right: 40, bottom: 40 };
    assert.equal(spotlight(square, viewport, ['0px', '0', '50%', '4px'], 0).radius, '0px 0px 50% 4px');
    assert.equal(spotlight(square, viewport, ['0px'], 8).radius, '8px');
    const outside = spotlight({ left: 900, top: 700, right: 940, bottom: 740 }, viewport, [], 0);
    assert.deepEqual({ left: outside.left, top: outside.top, width: outside.width, height: outside.height },
        { left: 796, top: 596, width: 0, height: 0 });
});

test('guide card flips horizontally and vertically and has finite narrow-screen geometry', () => {
    assert.deepEqual(cardPosition(null, 100, viewport), { left: 230, top: 250 });
    const box = { left: 600, top: 480, width: 100, height: 80, radius: '0' };
    assert.deepEqual(cardPosition(box, 100, viewport), { left: 248, top: 368 });
    assert.deepEqual(cardPosition(box, 100, { width: 20, height: 20 }), { left: 10, top: 10 });
});

test('cancelled or invalid visual waits acquire no browser resources', async () => {
    assert.equal(await waitForSurface(() => assert.fail('cancelled test ran'), AbortSignal.abort(), {
        timeoutMs: 100, attributeFilter: ['hidden'],
    }), false);
    await assert.rejects(waitForSurface(() => true, new AbortController().signal, {
        timeoutMs: Infinity, attributeFilter: [],
    }), /Invalid visual observation timeout/);
});
