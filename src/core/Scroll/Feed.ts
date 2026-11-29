'use client';
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { centeredScrollTop, historyScrollTop } from './History';
import { useSurfaceActive } from '../Surface';
import { createFeedEdgeRequests, type FeedBoundary, type FeedEdges } from './Edges';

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

export type FeedTarget = {
    readonly revision: number;
    readonly id: string | null;
    readonly pending: boolean;
    /** False on a settled target means the collection recovered to its latest window. */
    readonly found: boolean;
};

export type FeedScrollOptions = {
    /** Stable collection and viewport identity, independent of target and retained pages. */
    scope: string;
    enabled: boolean;
    target?: FeedTarget;
    onTargetCancel?: (target: FeedTarget) => void;
    edges?: FeedEdges;
    liveEdge?: FeedBoundary;
    itemAttribute: `data-${string}`;
    viewport: RefObject<HTMLDivElement | null>;
    content: RefObject<HTMLDivElement | null>;
};

const nearEdge = 100;
const scrollIdleMs = 120;

/** Load a collection's near edges and keep its reader positioned inside this viewport. */
export function useFeedScroll(input: FeedScrollOptions) {
    const surfaceActive = useSurfaceActive();
    const { itemAttribute, liveEdge = 'end' } = input;
    if (!/^data-[a-z0-9-]+$/.test(itemAttribute)) throw new Error('Invalid feed item attribute');
    const selector = `[${itemAttribute}]`;
    const state = {
        surfaceActive,
        edges: input.edges,
        target: input.target,
        onTargetCancel: input.onTargetCancel,
    };
    const current = useRef(state);
    const wake = useRef<(() => void) | null>(null);
    const controls = useRef<{
        latest(): void;
        releaseAnchor(): void;
        capture(): (() => boolean) | null;
    } | null>(null);
    const [showBottom, setShowBottom] = useState(false);
    const [targetId, setTargetId] = useState<string>();

    useLayoutEffect(() => {
        current.current = state;
        wake.current?.();
    });

    useLayoutEffect(() => {
        const viewportNode = input.viewport.current;
        const contentNode = input.content.current;
        setShowBottom(false);
        setTargetId(undefined);
        if (!input.enabled || !viewportNode || !contentNode) return;
        const viewport = viewportNode;
        const content = contentNode;
        const view = viewport.ownerDocument.defaultView;
        if (!view) return;

        let active = true;
        let initialized = false;
        let following = true;
        let layoutDirty = true;
        let frame = 0;
        let manualIdle = 0;
        let manual = false;
        let gesture = 0;
        let positionedTop: number | undefined;
        let appliedTarget: number | undefined;
        let ignoredTarget: number | undefined;
        const heldPointers = new Set<number>();

        const usable = () => active && current.current.surfaceActive && viewport.isConnected &&
            input.viewport.current === viewport && input.content.current === content &&
            viewport.clientHeight > 0 && !viewport.closest('[hidden], [inert], [aria-hidden="true"]');
        const distanceFrom = (edge: FeedBoundary) => Math.max(0, edge === 'start'
            ? viewport.scrollTop : viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop);
        const liveReached = () => {
            const edge = current.current.edges?.[liveEdge];
            return !edge || edge.complete === true;
        };
        const atLive = () => liveReached() && distanceFrom(liveEdge) <= 1;
        const away = () => !liveReached() || distanceFrom(liveEdge) > nearEdge;
        const pendingTarget = () => {
            const target = current.current.target;
            return target && target.revision !== appliedTarget && target.revision !== ignoredTarget
                ? target : undefined;
        };
        const retention = createFeedAnchorRetention({
            viewport,
            content,
            itemAttribute,
            gesture: () => gesture,
            current: () => usable() && initialized,
        });
        const retainReader = () => {
            if (!following) retention.retain();
        };
        const position = <Result,>(operation: () => Result): Result => {
            const result = operation();
            positionedTop = viewport.scrollTop;
            return result;
        };
        const scrollToLive = () => position(() => {
            viewport.scrollTop = liveEdge === 'end' ? viewport.scrollHeight : 0;
        });
        const cancelTarget = () => {
            const target = pendingTarget();
            if (target) {
                ignoredTarget = target.revision;
                if (target.pending) current.current.onTargetCancel?.(target);
            }
            setTargetId(undefined);
        };

        const schedule = (changedLayout = false) => {
            layoutDirty ||= changedLayout;
            if (active && !frame && current.current.surfaceActive) frame = view.requestAnimationFrame(reconcile);
        };
        const edgeRequests = createFeedEdgeRequests(schedule);
        const loadNearEdges = () => {
            const { edges } = current.current;
            if (!edges) return;
            const start = distanceFrom('start');
            const end = distanceFrom('end');
            const first = start <= end ? 'start' : 'end';
            const candidates: FeedBoundary[] = first === 'start' ? ['start', 'end'] : ['end', 'start'];
            const near = candidates.filter(edge => (edge === 'start' ? start : end) <= nearEdge &&
                edgeRequests.canLoad(edge, edges[edge]));
            if (!near.length) return;
            const items = content.querySelectorAll<HTMLElement>(selector);
            for (const edge of near) {
                const node = edge === 'start' ? items[0] : items[items.length - 1];
                const boundary = node?.getAttribute(itemAttribute);
                if (boundary == null || !edgeRequests.canLoad(edge, edges[edge], boundary)) continue;
                // Adding a page at the opposite end can evict the live window.
                // Take a fallback anchor even while following the live edge.
                if (following && edge !== liveEdge) retention.retain();
                void edgeRequests.load(edge, edges[edge], boundary);
                return;
            }
        };

        function reconcile() {
            frame = 0;
            if (!usable()) return;

            const target = pendingTarget();
            if (target) {
                setTargetId(undefined);
                if (target.pending || manual) return;
                if (target.found) {
                    const item = Array.from(content.querySelectorAll<HTMLElement>(selector))
                        .find(node => node.getAttribute(itemAttribute) === target.id);
                    if (!item) return;
                    const bounds = viewport.getBoundingClientRect();
                    const rect = item.getBoundingClientRect();
                    position(() => {
                        viewport.scrollTop = centeredScrollTop(viewport.scrollTop,
                            rect.top - bounds.top - viewport.clientTop, rect.height,
                            viewport.scrollHeight, viewport.clientHeight);
                    });
                    initialized = true;
                    following = false;
                    retainReader();
                    setTargetId(target.id ?? undefined);
                } else {
                    // The collection already replaced the unavailable target with its latest window.
                    scrollToLive();
                    initialized = true;
                    following = liveReached();
                    retention.clear();
                    retainReader();
                }
                appliedTarget = target.revision;
                layoutDirty = false;
            } else if (!manual && layoutDirty && content.querySelector(selector)) {
                if (!initialized || (following && liveReached())) {
                    scrollToLive();
                    initialized = true;
                    following = liveReached();
                    retention.clear();
                    retainReader();
                } else {
                    following = false;
                    if (!position(retention.restore)) retention.retain();
                }
                layoutDirty = false;
            }
            setShowBottom(away());
            if (initialized) loadNearEdges();
        }

        const settleManual = () => {
            if (manualIdle) view.clearTimeout(manualIdle);
            manualIdle = 0;
            if (heldPointers.size) return;
            manual = false;
            schedule();
        };
        const waitForScrollIdle = () => {
            if (manualIdle) view.clearTimeout(manualIdle);
            manualIdle = heldPointers.size ? 0 : view.setTimeout(settleManual, scrollIdleMs);
        };
        const scroll = () => {
            if (!usable()) return;
            const ownPosition = positionedTop !== undefined && Math.abs(viewport.scrollTop - positionedTop) < 0.5;
            positionedTop = undefined;
            if (manual && !ownPosition) {
                ++gesture;
                following = atLive();
                retainReader();
                waitForScrollIdle();
            }
            schedule();
        };
        const interact = () => {
            if (!usable()) return;
            ++gesture;
            manual = true;
            positionedTop = undefined;
            cancelTarget();
            following = atLive();
            retainReader();
            edgeRequests.onGesture();
            waitForScrollIdle();
            schedule();
        };
        const wheel = (event: WheelEvent) => {
            if (!event.ctrlKey && !event.shiftKey && Math.abs(event.deltaY) >= Math.abs(event.deltaX) && event.deltaY)
                interact();
        };
        const pointerdown = (event: PointerEvent) => {
            if (event.isPrimary === false || event.button > 0 || !usable()) return;
            if (event.pointerType === 'touch' || event.target === viewport) {
                heldPointers.add(event.pointerId);
                interact();
            }
        };
        const pointerend = (event: PointerEvent) => {
            if (heldPointers.delete(event.pointerId)) waitForScrollIdle();
        };
        const scrollend = () => {
            // A scripted smooth wheel flight can emit scrollend between frame writes.
            if (manual) waitForScrollIdle();
        };
        const blur = () => {
            heldPointers.clear();
            settleManual();
        };
        const keydown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
            if ((event.target as Element | null)?.closest?.('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"])')) return;
            if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) interact();
        };

        wake.current = () => {
            edgeRequests.observe(current.current.edges);
            if (current.current.surfaceActive) {
                if (!current.current.target) setTargetId(undefined);
                schedule();
            } else {
                heldPointers.clear();
                settleManual();
                if (frame) view.cancelAnimationFrame(frame);
                frame = 0;
            }
        };
        controls.current = {
            latest() {
                if (!usable()) return;
                cancelTarget();
                initialized = true;
                following = liveReached();
                scrollToLive();
                retention.clear();
                retainReader();
                setShowBottom(away());
                schedule();
            },
            releaseAnchor() {
                if (!usable()) return;
                cancelTarget();
                following = atLive();
                retainReader();
            },
            capture() {
                const restore = following ? null : retention.capture();
                return restore ? () => {
                    const restored = !manual && !following && position(restore);
                    if (restored) schedule();
                    return restored;
                } : null;
            },
        };
        viewport.addEventListener('scroll', scroll, { passive: true });
        viewport.addEventListener('wheel', wheel, { passive: true });
        viewport.addEventListener('pointerdown', pointerdown, { passive: true });
        viewport.ownerDocument.addEventListener('pointerup', pointerend, { capture: true, passive: true });
        viewport.ownerDocument.addEventListener('pointercancel', pointerend, { capture: true, passive: true });
        viewport.addEventListener('scrollend', scrollend, { passive: true });
        view.addEventListener('blur', blur);
        viewport.addEventListener('keydown', keydown);
        const resize = new ResizeObserver(() => schedule(true));
        resize.observe(viewport);
        resize.observe(content);
        const mutation = new MutationObserver(() => schedule(true));
        mutation.observe(content, { childList: true, subtree: true, characterData: true,
            attributes: true, attributeFilter: [itemAttribute] });
        wake.current();
        return () => {
            active = false;
            wake.current = null;
            controls.current = null;
            if (frame) view.cancelAnimationFrame(frame);
            if (manualIdle) view.clearTimeout(manualIdle);
            resize.disconnect();
            mutation.disconnect();
            viewport.removeEventListener('scroll', scroll);
            viewport.removeEventListener('wheel', wheel);
            viewport.removeEventListener('pointerdown', pointerdown);
            viewport.ownerDocument.removeEventListener('pointerup', pointerend, { capture: true });
            viewport.ownerDocument.removeEventListener('pointercancel', pointerend, { capture: true });
            viewport.removeEventListener('scrollend', scrollend);
            view.removeEventListener('blur', blur);
            viewport.removeEventListener('keydown', keydown);
        };
    }, [input.scope, input.enabled, input.viewport, input.content, itemAttribute, liveEdge, selector]);

    return {
        showBottom,
        targetId,
        latest: useCallback(() => controls.current?.latest(), []),
        releaseAnchor: useCallback(() => controls.current?.releaseAnchor(), []),
    };
}
