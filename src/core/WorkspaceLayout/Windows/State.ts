import type { WindowLayout, WindowGroup, WindowEntry, Side } from './Types';

export const copy = <T extends WindowLayout>(state: T): T => ({
    ...state,
    entries: state.entries.map((entry) => ({ ...entry, geometry: { ...entry.geometry } })),
    groups: state.groups.map((group) => ({ ...group, tabs: [...group.tabs] })),
    widths: { ...state.widths },
});
export const nextId = (state: WindowLayout) => `workspace-group-${++state.serial}`;
export const top = (state: WindowLayout) => Math.max(0, ...state.entries.map((entry) => entry.z)) + 1;
export const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));
export const groupFor = (state: WindowLayout, id: string) =>
    state.groups.find((group) => group.tabs.includes(id));
export const entryVisible = (entry: WindowEntry) =>
    !entry.closed && !entry.suspended;
export const visibleTabs = (state: WindowLayout, group: WindowGroup) =>
    group.tabs.filter((id) =>
        state.entries.some((entry) => entry.id === id && entryVisible(entry)));
export function activeTab(state: WindowLayout, group: WindowGroup) {
    const tabs = visibleTabs(state, group);
    return tabs.includes(group.active) ? group.active : tabs[0];
}
export function detach(state: WindowLayout, id: string) {
    for (const group of state.groups) {
        const index = group.tabs.indexOf(id);
        if (index < 0) continue;
        group.tabs.splice(index, 1);
        if (group.active === id)
            group.active = group.tabs[Math.min(index, group.tabs.length - 1)] ?? '';
    }
    state.groups = state.groups.filter((group) => group.tabs.length > 0);
}
export function activateInPlace(state: WindowLayout, id: string) {
    const entry = state.entries.find((item) => item.id === id);
    if (!entry) return;
    entry.closed = false;
    entry.z = top(state);
    state.active = id;
    const group = groupFor(state, id);
    if (group) group.active = id;
}
export function appendGroup(state: WindowLayout, id: string, side: Side, index?: number, weight = 1) {
    const group: WindowGroup = {
        id: nextId(state),
        side,
        tabs: [id],
        active: id,
        weight
    };
    const siblings = state.groups.filter((item) => item.side === side);
    const at = index === undefined ? siblings.length : clamp(index, 0, siblings.length);
    const next = siblings[at],
        previous = siblings[at - 1];
    state.groups.splice(
        next
            ? state.groups.indexOf(next)
            : previous
              ? state.groups.indexOf(previous) + 1
              : state.groups.length,
        0,
        group,
    );
    return group;
}
