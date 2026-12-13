import { nextNavigationIndex } from '../../Navigation/Navigation';

/** Roving order of visible tabs; absent identity never activates another tab. */
export function nextTab(tabs: readonly string[], id: string, key: string): string | undefined {
    const current = tabs.indexOf(id);
    if (current === -1) return undefined;
    const index = nextNavigationIndex(key, tabs.length, current, { axis: 'horizontal', loop: true });
    return index === undefined ? undefined : tabs[index];
}
