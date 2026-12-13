import { copy, groupFor, detach, nextId, appendGroup, activateInPlace, clamp } from './State';
import type { LateralSide, WindowLayout, WindowGroup, WindowMetrics, DropTarget, Rect } from './Types';

export function dockEntry<T extends WindowLayout>(value: T, id: string, target: DropTarget): T {
    const state = copy(value),
        entry = state.entries.find((item) => item.id === id);
    if (!entry) return state;
    const old = groupFor(state, id),
        destination = state.groups.find((group) => group.id === target.groupId);
    if (
        destination === old &&
        destination?.tabs.length === 1
    ) {
        activateInPlace(state, id);
        return state;
    }
    detach(state, id);
    if (
        destination &&
        target.mode === 'tab'
    ) {
        if (!state.groups.includes(destination)) state.groups.push(destination);
        const at = target.beforeId ? destination.tabs.indexOf(target.beforeId) : -1;
        destination.tabs.splice(at < 0 ? destination.tabs.length : at, 0, id);
        destination.active = id;
    } else if (destination) {
        const weight = destination.weight / 2;
        destination.weight = weight;
        const group: WindowGroup = {
            id: nextId(state),
            side: target.side,
            tabs: [id],
            active: id,
            weight,
        };
        const at = state.groups.indexOf(destination);
        state.groups.splice(at + (target.mode === 'after' ? 1 : 0), 0, group);
    } else appendGroup(state, id, target.side);
    entry.geometry.mode = target.side;
    activateInPlace(state, id);
    return state;
}
export function floatEntry<T extends WindowLayout>(
    value: T,
    id: string,
    rect?: Partial<Rect>,
): T {
    const state = copy(value),
        entry = state.entries.find((item) => item.id === id);
    if (!entry) return state;
    detach(state, id);
    entry.geometry = {
        ...entry.geometry,
        ...rect,
        mode: 'floating'
    };
    activateInPlace(state, id);
    return state;
}
export function resizeColumns<T extends WindowLayout>(
    value: T,
    side: LateralSide,
    width: number,
    metrics: WindowMetrics,
): T {
    const state = copy(value);
    state.widths[side] = Math.max(metrics.minColumnWidth, width);
    return state;
}
export function resizeGroups<T extends WindowLayout>(
    value: T,
    first: string,
    second: string,
    ratio: number,
    metrics: WindowMetrics,
): T {
    const state = copy(value),
        a = state.groups.find((group) => group.id === first),
        b = state.groups.find((group) => group.id === second);
    if (
        a &&
        b
    ) {
        const total = a.weight + b.weight;
        a.weight = total * clamp(ratio, metrics.minGroupFraction, 1 - metrics.minGroupFraction);
        b.weight = total - a.weight;
    }
    return state;
}
