import { clamp, visibleTabs, activeTab, entryVisible } from './State';
import type { LateralSide, Side, WindowGeometry, WindowLayout, WindowMetrics, Rect } from './Types';

export function clampWindow(g: WindowGeometry, width: number, height: number, metrics: WindowMetrics): WindowGeometry {
    const w = clamp(g.width, Math.min(metrics.minFloatingWidth, width), Math.max(1, width)),
        h = clamp(g.height, Math.min(metrics.minFloatingHeight, height), Math.max(1, height));
    return {
        ...g,
        width: w,
        height: h,
        x: clamp(g.x, 0, Math.max(0, width - w)),
        y: clamp(g.y, 0, Math.max(0, height - h)),
    };
}
export type LayoutRects = {
    groups: Map<string, Rect>;
    entries: Map<string, Rect>;
    widths: Record<LateralSide, number>;
    content: Rect;
};
export function layoutRects(state: WindowLayout, width: number, height: number, metrics: WindowMetrics): LayoutRects {
    if (state.classic) {
        const groups = new Map<string, Rect>(),
            entries = new Map<string, Rect>();
        const tools = state.groups.filter(
            (group) => group.side !== 'center' && visibleTabs(state, group).length,
        );
        const preferred = tools.map(group => ({
            group,
            width: Math.min(
                metrics.classicMaxWidth,
                state.entries.find((entry) => entry.id === activeTab(state, group))?.geometry
                    .width ?? metrics.classicFallbackWidth,
            ),
        }));
        const total = preferred.reduce((sum, value) => sum + value.width, 0),
            available = Math.max(
                0,
                width - Math.min(metrics.contentMinWidth, width * metrics.classicContentFraction) - tools.length * metrics.divider,
            ),
            scale = total > available ? available / total : 1;
        const widths = {
            left: 0,
            right: 0,
        };
        for (const { group, width } of preferred)
            widths[group.side as LateralSide] += width * scale + metrics.divider;
        const content = {
            x: widths.left,
            y: 0,
            width: Math.max(0, width - widths.left - widths.right),
            height,
        };
        let left = 0,
            right = content.x + content.width;
        for (const { group, width } of preferred) {
            const w = width * scale,
                rect = {
                    x: group.side === 'left' ? left : right + metrics.divider,
                    y: 0,
                    width: w,
                    height,
                };
            if (group.side === 'left') left += w + metrics.divider;
            else right += w + metrics.divider;
            groups.set(group.id, rect);
            const active = activeTab(state, group);
            if (active) entries.set(active, rect);
        }
        for (const group of state.groups.filter(
            (group) => group.side === 'center' && visibleTabs(state, group).length,
        )) {
            groups.set(group.id, content);
            const active = activeTab(state, group);
            if (active) entries.set(active, content);
        }
        for (const entry of state.entries)
            if (
                entry.geometry.mode === 'floating' &&
                entryVisible(entry)
            )
                entries.set(entry.id, clampWindow(entry.geometry, width, height, metrics));
        return { groups, entries, widths, content };
    }
    const groups = new Map<string, Rect>(),
        entries = new Map<string, Rect>();
    const sides = (['left', 'right'] as const).filter((side) =>
        state.groups.some((group) => group.side === side && visibleTabs(state, group).length));
    const widths = {
        left: 0,
        right: 0,
    },
        available = Math.max(
            0,
            width - Math.min(metrics.contentMinWidth, width * metrics.splitContentFraction) - sides.length * metrics.divider,
        );
    const sum = sides.reduce((total, side) => total + state.widths[side], 0),
        scale = sum > available ? available / sum : 1;
    for (const side of sides) widths[side] = Math.round(state.widths[side] * scale);
    const content = {
        x: widths.left + (widths.left ? metrics.divider : 0),
        y: 0,
        width: Math.max(
            0,
            width -
                widths.left -
                widths.right -
                (widths.left ? metrics.divider : 0) -
                (widths.right ? metrics.divider : 0),
        ),
        height,
    };
    for (const side of [...sides, 'center'] as Side[]) {
        const list = state.groups.filter(
                (group) => group.side === side && visibleTabs(state, group).length,
            ),
            total = list.reduce((sum, group) => sum + group.weight, 0),
            space = Math.max(0, height - (list.length - 1) * metrics.divider);
        let y = 0;
        list.forEach((group, index) => {
            const h =
                index === list.length - 1 ? height - y : Math.round((space * group.weight) / total);
            const rect = {
                x: side === 'center' ? content.x : side === 'left' ? 0 : width - widths.right,
                y,
                width: side === 'center' ? content.width : widths[side],
                height: h,
            };
            groups.set(group.id, rect);
            const active = activeTab(state, group),
                header = metrics.headerHeight;
            if (active)
                entries.set(active, { ...rect, y: y + header, height: Math.max(0, h - header) });
            y += h + metrics.divider;
        });
    }
    for (const entry of state.entries)
        if (
            entry.geometry.mode === 'floating' &&
            entryVisible(entry)
        ) {
            const g = clampWindow(entry.geometry, width, height, metrics);
            entries.set(entry.id, g);
        }
    return { groups, entries, widths, content };
}
