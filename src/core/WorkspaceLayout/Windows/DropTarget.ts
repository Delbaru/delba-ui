import type { WindowLayout, DropTarget, Rect, WindowMetrics } from './Types';
import type { LayoutRects } from './Geometry';

export type TabRect = Rect & { id: string; groupId: string };
export type WindowDrop = { target: DropTarget; rect: Rect; kind: 'tab' | 'area' };

/** Layout and tab bounds are captured once per drag, before any visual writes. */
export function dropTarget(
    state: WindowLayout,
    layout: LayoutRects,
    width: number,
    height: number,
    x: number,
    y: number,
    metrics: WindowMetrics,
    id?: string,
    tabs: readonly TabRect[] = [],
): WindowDrop | null {
    if (
        x < 0 ||
        y < 0 ||
        x > width ||
        y > height
    ) return null;
    for (const group of state.groups) {
        const rect = layout.groups.get(group.id);
        if (
            !rect ||
            x < rect.x ||
            x > rect.x + rect.width ||
            y < rect.y ||
            y > rect.y + rect.height
        )
            continue;
        if (y < rect.y + metrics.headerHeight) {
            const candidates = tabs.filter((tab) => tab.groupId === group.id && tab.id !== id),
                before = candidates.find((tab) => x < tab.x + tab.width / 2);
            const position =
                before?.x ??
                (candidates.at(-1) ? candidates.at(-1)!.x + candidates.at(-1)!.width : rect.x + 1);
            return {
                target: { side: group.side, groupId: group.id, mode: 'tab', beforeId: before?.id },
                rect: {
                    x: Math.min(rect.x + rect.width - metrics.tabMarkerWidth - 1, Math.max(rect.x + 1, position)),
                    y: rect.y + metrics.tabMarkerInset,
                    width: metrics.tabMarkerWidth,
                    height: Math.max(0, metrics.headerHeight - 2 * metrics.tabMarkerInset),
                },
                kind: 'tab',
            };
        }
        if (group.side === 'center') continue;
        const self = group.tabs.length === 1 &&
            group.tabs[0] === id,
            ratio = (y - rect.y - metrics.headerHeight) / Math.max(1, rect.height - metrics.headerHeight);
        const mode = self ? 'tab' : ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'tab';
        return {
            target: { side: group.side, groupId: group.id, mode },
            rect:
                mode === 'tab'
                    ? rect
                    : {
                          ...rect,
                          y: rect.y + (mode === 'after' ? rect.height / 2 : 0),
                          height: rect.height / 2,
                      },
            kind: 'area',
        };
    }
    if (
        y < metrics.headerHeight &&
        x >= layout.content.x &&
        x <= layout.content.x + layout.content.width &&
        !state.groups.some((group) => group.side === 'center' && layout.groups.has(group.id))
    )
        return {
            target: { side: 'center', mode: 'tab' },
            rect: layout.content,
            kind: 'area',
        };
    const side = x < metrics.edgeHitWidth ? 'left' : x > width - metrics.edgeHitWidth ? 'right' : null;
    if (!side) return null;
    const w = Math.min(state.widths[side], width * metrics.splitContentFraction);
    return {
        target: { side, mode: 'tab' },
        rect: { x: side === 'left' ? 0 : width - w, y: 0, width: w, height },
        kind: 'area',
    };
}
