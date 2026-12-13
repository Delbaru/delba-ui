import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutRects, dockEntry, resizeGroups, floatEntry, dropTarget, nextTab, type WindowLayout, type WindowMetrics } from '../../../src/core/WorkspaceLayout/Windows';

const metrics: WindowMetrics = {
    divider: 4, headerHeight: 38, minFloatingWidth: 320, minFloatingHeight: 240,
    classicMaxWidth: 520, classicFallbackWidth: 480, contentMinWidth: 340,
    classicContentFraction: 0.4, splitContentFraction: 0.45, edgeHitWidth: 64,
    tabMarkerInset: 4, tabMarkerWidth: 2, minColumnWidth: 220, minGroupFraction: 0.08,
};

function fixture() {
    return {
        entries: ['a', 'b'].map(id => ({
            id, z: 1, geometry: { x: 0, y: 0, width: 400, height: 400, mode: 'right' as const },
            domain: { key: id },
        })),
        groups: [{ id: 'group', side: 'right' as const, tabs: ['a', 'b'], active: 'a', weight: 1 }],
        widths: { left: 360, right: 480 }, active: 'a', serial: 1, route: 'unchanged',
    } satisfies WindowLayout & { route: string; entries: (WindowLayout['entries'][number] & { domain: { key: string } })[] };
}

test('grouped windows preserve host identity and do not mutate the accepted layout', () => {
    const initial = fixture();
    const before = structuredClone(initial);
    const split = dockEntry(initial, 'b', { side: 'right', groupId: 'group', mode: 'after' });
    assert.deepEqual(initial, before);
    assert.equal(split.route, 'unchanged');
    assert.equal(split.entries[1]?.domain.key, 'b');
    assert.equal(split.groups.length, 2);
    const rects = layoutRects(split, 1600, 800, metrics);
    const [upper, lower] = split.groups;
    assert.ok(upper && lower);
    const first = rects.groups.get(upper.id);
    const second = rects.groups.get(lower.id);
    assert.ok(first && second);
    assert.equal(first.height + metrics.divider, second.y);
    assert.equal(rects.content.x + rects.content.width + metrics.divider, first.x);
    const larger = resizeGroups(split, upper.id, lower.id, 0.7, metrics);
    assert.ok(layoutRects(larger, 1600, 800, metrics).groups.get(upper.id)!.height > first.height);
    const floating = floatEntry(split, 'b', { x: 1800, y: -4 });
    assert.deepEqual(layoutRects(floating, 500, 300, metrics).entries.get('b'), {
        x: 100, y: 0, width: 400, height: 300, mode: 'floating',
    });
});

test('drop projection uses authored header geometry and keyboard order', () => {
    const state = fixture();
    const rects = layoutRects(state, 1600, 800, metrics);
    const target = dropTarget(state, rects, 1600, 800, 1150, 5, metrics, 'b', [
        { id: 'a', groupId: 'group', x: 1120, y: 0, width: 180, height: 38 },
    ]);
    assert.equal(target?.target.beforeId, 'a');
    assert.equal(target?.rect.width, metrics.tabMarkerWidth);
    assert.equal(nextTab(['a', 'b'], 'a', 'ArrowLeft'), 'b');
    assert.equal(nextTab(['a', 'b'], 'removed', 'Home'), undefined);
});
