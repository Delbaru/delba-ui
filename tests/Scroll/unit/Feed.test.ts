import assert from 'node:assert/strict';
import test from 'node:test';
import { createFeedAnchorRetention } from '../../../src/core/Scroll/Feed';
import { createFeedEdgeRequests, type FeedEdge } from '../../../src/core/Scroll/Edges';

function feed() {
    let gesture = 0;
    let current = true;
    let ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    let top = 150;
    let writes = 0;
    let measurements = 0;
    const heights = new Map<string, number>();
    const height = () => ids.reduce((total, id) => total + (heights.get(id) ?? 100), 0);
    const viewport = {
        getBoundingClientRect: () => ({ top: 20, bottom: 220 }),
        get scrollTop() { return top; },
        set scrollTop(value: number) { top = value; writes++; },
        get scrollHeight() { return height(); },
        clientHeight: 200,
    } as unknown as HTMLElement;
    const offset = (id: string) => {
        const index = ids.indexOf(id);
        return ids.slice(0, index).reduce((total, item) => total + (heights.get(item) ?? 100), 0) - top;
    };
    const content = {
        querySelectorAll: () => ids.map(id => ({
            getAttribute: () => id,
            getBoundingClientRect: () => {
                measurements++;
                const itemTop = 20 + offset(id);
                return { top: itemTop, bottom: itemTop + (heights.get(id) ?? 100) };
            },
        })),
    } as unknown as HTMLElement;
    const retention = createFeedAnchorRetention({
        viewport,
        content,
        itemAttribute: 'data-feed-item',
        gesture: () => gesture,
        current: () => current,
    });
    return {
        retention,
        heights,
        offset,
        replace(next: string[]) { ids = next; },
        move(value: number) { ++gesture; top = value; },
        invalidate() { current = false; },
        get top() { return top; },
        get writes() { return writes; },
        get measurements() { return measurements; },
    };
}

test('automatic prepend and retained-page refresh preserve the visible item without an explicit command', () => {
    const scope = feed();
    scope.retention.retain();
    scope.replace(['older-1', 'older-2', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.top, 350);
    assert.equal(scope.offset('b'), -50);
    scope.replace(['older-0', 'older-1', 'older-2', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.top, 450);
    assert.equal(scope.offset('b'), -50);
});

test('deleting the first visible item retains its surviving neighbour through later media growth', () => {
    const scope = feed();
    scope.retention.retain();
    assert.equal(scope.offset('c'), 50);
    scope.replace(['a', 'c', 'd', 'e', 'f', 'g', 'h']);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.offset('c'), 50);
    assert.equal(scope.top, 50);
    scope.heights.set('a', 180);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.offset('c'), 50);
    assert.equal(scope.top, 130);
});

test('an explicit restore and automatic reconciliation cannot compensate twice', () => {
    const scope = feed();
    scope.retention.retain();
    const explicit = scope.retention.capture();
    assert.ok(explicit);
    scope.replace(['older-1', 'older-2', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    assert.equal(scope.retention.restore(), true);
    const writes = scope.writes;
    assert.equal(explicit(), true);
    assert.equal(scope.top, 350);
    assert.equal(scope.writes, writes);
    assert.equal(explicit(), false);
});

test('a newer manual scroll fences both old automatic and explicit snapshots', () => {
    const scope = feed();
    scope.retention.retain();
    const explicit = scope.retention.capture();
    assert.ok(explicit);
    scope.replace(['older-1', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    scope.move(300);
    assert.equal(scope.retention.restore(), false);
    assert.equal(explicit(), false);
    assert.equal(scope.top, 300);
    scope.retention.retain();
    scope.heights.set('a', 150);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.top, 350);
});

test('scope replacement, unmount, anchor mode and bottom-follow can invalidate positioning', () => {
    const scope = feed();
    scope.retention.retain();
    const explicit = scope.retention.capture();
    assert.ok(explicit);
    scope.invalidate();
    scope.replace(['older-1', 'a', 'b', 'c', 'd']);
    assert.equal(scope.retention.restore(), false);
    assert.equal(explicit(), false);
    assert.equal(scope.writes, 0);
});

test('automatic snapshots measure a bounded neighbourhood and tolerate replacement of every anchor', () => {
    const scope = feed();
    scope.replace(Array.from({ length: 1000 }, (_, index) => String(index)));
    scope.move(100);
    scope.retention.retain();
    assert.ok(scope.measurements <= 18);
    scope.replace(['new-1', 'new-2', 'new-3']);
    assert.equal(scope.retention.restore(), false);
    assert.equal(scope.top, 100);
});

test('automatic snapshots near the tail of a thousand-row feed use logarithmic layout reads', () => {
    const scope = feed();
    scope.replace(Array.from({ length: 1000 }, (_, index) => String(index)));
    scope.move(90_050);
    scope.retention.retain();
    assert.ok(scope.measurements <= 32, `Expected at most 32 rect reads, received ${scope.measurements}`);
    scope.replace(['new', ...Array.from({ length: 1000 }, (_, index) => String(index))]);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.top, 90_150);
});

test('releasing deep-link recenter into retention preserves the currently visible position for prepend and media', () => {
    const scope = feed();
    // releaseAnchor switches the hook's current predicate from deep-link mode
    // to reader mode, then captures this exact visible position once.
    scope.retention.retain();
    const offset = scope.offset('b');
    scope.replace(['older', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.offset('b'), offset);
    scope.heights.set('a', 160);
    assert.equal(scope.retention.restore(), true);
    assert.equal(scope.offset('b'), offset);
});

function edge(load: FeedEdge['load'], state?: Partial<FeedEdge>): FeedEdge {
    return { available: true, pending: false, load, retry: async () => undefined, ...state };
}

test('automatic requests admit one edge at a time and require boundary progress', async () => {
    const requests = createFeedEdgeRequests(() => {});
    const calls: string[] = [];
    let finishStart!: () => void;
    const start = edge(() => {
        calls.push('start');
        return new Promise<void>(resolve => { finishStart = resolve; });
    });
    const end = edge(async () => { calls.push('end'); });
    const pending = requests.load('start', start, 'first');
    await requests.load('start', start, 'different-first');
    await requests.load('end', end, 'last');
    assert.deepEqual(calls, ['start']);
    finishStart();
    await pending;
    await requests.load('start', start, 'first');
    await requests.load('end', end, 'last');
    await requests.load('end', end, 'last');
    assert.deepEqual(calls, ['start', 'end']);
});

test('declined admission can reconsider the same boundary when the collection becomes ready', async () => {
    const requests = createFeedEdgeRequests(() => {});
    let declined = 0;
    let accepted = 0;
    const start = edge(async () => { declined++; return false; });
    const end = edge(async () => { accepted++; return true; });
    requests.observe({ start, end });
    await requests.load('start', start, 'first');
    await requests.load('start', start, 'first');
    await requests.load('end', end, 'last');
    assert.equal(declined, 1);
    assert.equal(accepted, 1);
    requests.observe({ start: { ...start, pending: true }, end });
    await requests.load('end', end, 'other-last');
    assert.equal(accepted, 1);
    requests.observe({ start, end });
    await requests.load('start', edge(end.load), 'first');
    assert.equal(accepted, 2);
});

test('blocked or rejected requests stay blocked and viewport filling has a per-gesture limit', async () => {
    const requests = createFeedEdgeRequests(() => {});
    const calls: string[] = [];
    const load = (id: string) => async () => { calls.push(id); };
    await requests.load('end', edge(load('pending'), { pending: true }), '0');
    await requests.load('end', edge(load('error'), { error: '' }), '0');
    await requests.load('end', edge(load('exhausted'), { available: false }), '0');
    await requests.load('end', edge(async () => {
        calls.push('rejected');
        throw new Error('network error');
    }), '0');
    await requests.load('end', edge(load('retry')), '0');
    assert.deepEqual(calls, ['rejected']);
    for (const id of ['1', '2', '3', '4', '5']) await requests.load('end', edge(load(id)), id);
    assert.deepEqual(calls, ['rejected', '1', '2', '3']);
    requests.onGesture();
    await requests.load('end', edge(load('4')), '4');
    assert.deepEqual(calls, ['rejected', '1', '2', '3', '4']);
});
