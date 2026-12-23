import { historyScrollTop } from './History';

type FeedAnchorCandidate = { id: string; offset: number };
type FeedAnchorSnapshot = { candidates: readonly FeedAnchorCandidate[]; gesture: number };

/** Internal DOM anchor owner, shared by explicit history commands and automatic retained-page refreshes. */
export function createFeedAnchorRetention(input: {
    viewport: HTMLElement;
    content: HTMLElement;
    itemAttribute: `data-${string}`;
    gesture: () => number;
    current: () => boolean;
}) {
    const { viewport, content, itemAttribute } = input;
    const selector = `[${itemAttribute}]`;
    let retained: FeedAnchorSnapshot | null = null;
    let capture = 0;
    const read = (limit: number, preferredId?: string): FeedAnchorSnapshot | null => {
        if (!input.current()) return null;
        const bounds = viewport.getBoundingClientRect();
        const items = Array.from(content.querySelectorAll<HTMLElement>(selector));
        // Feed items are in vertical DOM order. Binary search avoids measuring
        // every preceding row when the reader is near the end of a long page.
        const rects = new Map<HTMLElement, DOMRect>();
        const rect = (node: HTMLElement) => {
            const known = rects.get(node);
            if (known) return known;
            const measured = node.getBoundingClientRect();
            rects.set(node, measured);
            return measured;
        };
        let low = 0;
        let high = items.length;
        while (low < high) {
            const middle = Math.floor((low + high) / 2);
            const node = items[middle];
            if (node && rect(node).bottom <= bounds.top) low = middle + 1;
            else high = middle;
        }
        const preferred = preferredId === undefined
            ? -1 : items.findIndex(node => node.getAttribute(itemAttribute) === preferredId);
        const preferredNode = items[preferred];
        const first = preferredNode && rect(preferredNode).bottom > bounds.top &&
            rect(preferredNode).top < bounds.bottom ? preferred : low;
        const visible = items[first];
        if (!visible || rect(visible).top >= bounds.bottom) return null;
        // Automatic scroll snapshots measure a bounded neighbourhood. Explicit loads
        // preserve the existing all-neighbour fallback when a complete page disappears.
        const after = Number.isFinite(limit) ? items.slice(first, first + Math.ceil(limit / 2)) : items.slice(first);
        const before = Number.isFinite(limit) ? items.slice(Math.max(0, first - Math.floor(limit / 2)), first).reverse() : items.slice(0, first).reverse();
        const candidates = [...after, ...before].flatMap(node => {
            const id = node.getAttribute(itemAttribute);
            return id === null ? [] : [{ id, offset: rect(node).top - bounds.top }];
        });
        return candidates.length ? { candidates, gesture: input.gesture() } : null;
    };
    const restore = (snapshot: FeedAnchorSnapshot | null): string | undefined => {
        if (!snapshot || snapshot.gesture !== input.gesture() || !input.current()) return undefined;
        const nodes = new Map(Array.from(content.querySelectorAll<HTMLElement>(selector))
            .map(node => [node.getAttribute(itemAttribute), node]));
        const anchor = snapshot.candidates.find(candidate => nodes.has(candidate.id));
        if (!anchor) return undefined;
        const node = nodes.get(anchor.id);
        if (!node) return undefined;
        const offset = node.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
        const top = historyScrollTop(viewport.scrollTop, anchor.offset, offset, viewport.scrollHeight, viewport.clientHeight);
        // Native anchoring or an explicit restore may already have compensated.
        if (top !== viewport.scrollTop) viewport.scrollTop = top;
        return anchor.id;
    };
    return {
        retain() { retained = read(16); },
        clear() { retained = null; },
        restore() {
            const anchor = restore(retained);
            if (anchor === undefined) return false;
            retained = read(16, anchor);
            return true;
        },
        capture() {
            const snapshot = read(Number.POSITIVE_INFINITY);
            if (!snapshot) return null;
            const captured = ++capture;
            let used = false;
            return () => {
                if (used || captured !== capture) return false;
                used = true;
                const anchor = restore(snapshot);
                if (anchor === undefined) return false;
                retained = read(16, anchor);
                return true;
            };
        },
    };
}
