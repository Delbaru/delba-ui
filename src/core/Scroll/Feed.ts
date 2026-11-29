'use client';
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { centeredScrollTop, historyScrollTop } from './History';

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
    const read = (limit: number): FeedAnchorSnapshot | null => {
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
        const first = low;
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
    const restore = (snapshot: FeedAnchorSnapshot | null): boolean => {
        if (!snapshot || snapshot.gesture !== input.gesture() || !input.current()) return false;
        const nodes = new Map(Array.from(content.querySelectorAll<HTMLElement>(selector))
            .map(node => [node.getAttribute(itemAttribute), node]));
        const anchor = snapshot.candidates.find(candidate => nodes.has(candidate.id));
        if (!anchor) return false;
        const node = nodes.get(anchor.id);
        if (!node) return false;
        const offset = node.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
        const top = historyScrollTop(viewport.scrollTop, anchor.offset, offset, viewport.scrollHeight, viewport.clientHeight);
        // Native anchoring or an explicit restore may already have compensated.
        if (top !== viewport.scrollTop) viewport.scrollTop = top;
        return true;
    };
    return {
        retain() { retained = read(16); },
        clear() { retained = null; },
        restore() {
            const restored = restore(retained);
            if (restored) retained = read(16);
            return restored;
        },
        capture() {
            const snapshot = read(Number.POSITIVE_INFINITY);
            if (!snapshot) return null;
            const captured = ++capture;
            let used = false;
            return () => {
                if (used || captured !== capture) return false;
                used = true;
                const restored = restore(snapshot);
                if (restored) retained = read(16);
                return restored;
            };
        },
    };
}

/** Follow content growth without moving a reader who explicitly left the end. */
export function useFeedScroll(input: {
    scope: string;
    enabled: boolean;
    anchorId?: string | null;
    /** Attribute supplied by the content owner; no knowledge of message IDs. */
    itemAttribute: `data-${string}`;
    viewport: RefObject<HTMLDivElement | null>;
    content: RefObject<HTMLDivElement | null>;
}) {
    const itemAttribute = input.itemAttribute;
    if (!/^data-[a-z0-9-]+$/.test(itemAttribute)) throw new Error('Invalid feed item attribute');
    const selector = `[${itemAttribute}]`;
    const history = useRef<(() => (() => boolean) | null) | null>(null);
    const readerPosition = useRef<ReturnType<typeof createFeedAnchorRetention> | null>(null);
    const captureHistoryAnchor = useCallback(() => history.current?.() ?? null, []);
    const following = useRef(true),
        anchored = useRef(false),
        [showBottom, setShowBottom] = useState(false);
    const latest = useCallback(() => {
        following.current = true;
        anchored.current = false;
        readerPosition.current?.clear();
        const node = input.viewport.current;
        if (node) node.scrollTop = node.scrollHeight;
        setShowBottom(false);
    }, [input.viewport]);
    // An external attention change releases the anchor without scrolling.
    const releaseAnchor = useCallback(() => {
        if (!anchored.current) return;
        anchored.current = false;
        const node = input.viewport.current;
        if (!node) return;
        const away = node.scrollHeight - node.scrollTop - node.clientHeight > 100;
        following.current = !away;
        if (away) readerPosition.current?.retain();
        else readerPosition.current?.clear();
        setShowBottom(away);
    }, [input.viewport]);
    useLayoutEffect(() => {
        const viewport = input.viewport.current,
            content = input.content.current;
        following.current = !input.anchorId;
        anchored.current = false;
        setShowBottom(false);
        if (!input.enabled || !viewport || !content) return;
        const view = viewport.ownerDocument.defaultView;
        if (!view) return;
        let active = true, gesture = 0, frameRevision = 0, manualRevision = 0;
        let initialized = false,
            frame = 0,
            manualFrame = 0,
            manualIdle = 0,
            manual = false,
            pendingManual = false,
            pointerIntent = false,
            positioning = false;
        let positionedTop: number | null = null;
        const heldPointers = new Set<number>();
        anchored.current = Boolean(input.anchorId);
        // This is the existing near-bottom affordance, not permission for a resize to scroll.
        const away = () => viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 100;
        const retention = createFeedAnchorRetention({
            viewport,
            content,
            itemAttribute,
            gesture: () => gesture,
            current: () => active && initialized && !following.current && !anchored.current &&
                input.viewport.current === viewport && input.content.current === content && viewport.isConnected,
        });
        readerPosition.current = retention;
        const position = <Result,>(operation: () => Result): Result => {
            positioning = true;
            try {
                return operation();
            } finally {
                positioning = false;
                positionedTop = viewport.scrollTop;
            }
        };
        history.current = () => {
            const restore = retention.capture();
            return restore ? () => {
                if (pendingManual) return false;
                const restored = position(restore);
                if (restored) {
                    if (!heldPointers.size && !pointerIntent) manual = false;
                    setShowBottom(away());
                }
                return restored;
            } : null;
        };
        const reconcile = (scheduledGesture: number, revision: number) => {
            if (!active || revision !== frameRevision) return;
            frame = 0;
            if (scheduledGesture !== gesture || pendingManual || input.viewport.current !== viewport ||
                input.content.current !== content || !viewport.isConnected) return;
            if (!content.querySelector(selector)) return;
            if (anchored.current) {
                const target = Array.from(
                    content.querySelectorAll<HTMLElement>(selector),
                ).find((node) => node.getAttribute(itemAttribute) === input.anchorId);
                if (!target) return;
                const bounds = viewport.getBoundingClientRect();
                const rect = target.getBoundingClientRect();
                position(() => {
                    viewport.scrollTop = centeredScrollTop(viewport.scrollTop,
                        rect.top - bounds.top - viewport.clientTop, rect.height,
                        viewport.scrollHeight, viewport.clientHeight);
                });
                initialized = true;
                retention.clear();
            } else if (!initialized || following.current) {
                position(() => { viewport.scrollTop = viewport.scrollHeight; });
                initialized = true;
                retention.clear();
            } else {
                if (!heldPointers.size && !pointerIntent) manual = false;
                if (!position(retention.restore)) retention.retain();
            }
            setShowBottom(away());
        };
        const schedule = () => {
            if (!active || frame) return;
            const scheduledGesture = gesture;
            const revision = ++frameRevision;
            frame = view.requestAnimationFrame(() => reconcile(scheduledGesture, revision));
        };
        const settleManual = () => {
            if (manualFrame) view.cancelAnimationFrame(manualFrame);
            manualFrame = 0;
            if (manualIdle) view.clearTimeout(manualIdle);
            manualIdle = 0;
            const scrolledGesture = gesture;
            const revision = ++manualRevision;
            // Scrollbar/touch pointers can be held through several frames before
            // their first scroll. After release, retain ownership through momentum.
            if (heldPointers.size > 0) return;
            if (pointerIntent) {
                manualIdle = view.setTimeout(() => {
                    manualIdle = 0;
                    if (!active || revision !== manualRevision) return;
                    pointerIntent = false;
                    settleManual();
                }, 120);
                return;
            }
            manualFrame = view.requestAnimationFrame(() => {
                if (!active || revision !== manualRevision) return;
                manualFrame = 0;
                if (gesture !== scrolledGesture) return;
                manual = false;
                if (pendingManual) {
                    // A wheel at an edge or a touch tap may never emit scroll.
                    pendingManual = false;
                    schedule();
                }
            });
        };
        const scroll = () => {
            if (!active || !initialized || input.viewport.current !== viewport || input.content.current !== content) return;
            const ownPosition = positioning || positionedTop !== null && Math.abs(viewport.scrollTop - positionedTop) < 0.5;
            positionedTop = null;
            // Native layout, scroll anchoring and our own positioning also emit scroll.
            // Only a reader gesture may change the follow latch.
            if (manual && !ownPosition) {
                ++gesture;
                following.current = !away();
                pendingManual = false;
                retention.retain();
                settleManual();
            }
            setShowBottom(away());
        };
        const interact = () => {
            if (!active) return;
            gesture++;
            anchored.current = false;
            manual = true;
            pendingManual = true;
            retention.retain();
            if (frame) view.cancelAnimationFrame(frame);
            frame = 0;
            ++frameRevision;
            settleManual();
        };
        const pointerdown = (event: PointerEvent) => {
            // Clicking a reaction/button must not disable feed following. Touch
            // scrolling or a native scrollbar drag is a possible scroll gesture.
            if (event.isPrimary === false || event.button > 0) return;
            if (event.pointerType === 'touch' || event.target === viewport) {
                heldPointers.add(event.pointerId ?? 0);
                pointerIntent = true;
                interact();
            }
        };
        const pointerend = (event: PointerEvent) => {
            if (!heldPointers.delete(event.pointerId ?? 0)) return;
            if (!heldPointers.size) settleManual();
        };
        const scrollend = () => {
            if (!active || heldPointers.size) return;
            pointerIntent = false;
            settleManual();
        };
        const blur = () => {
            if (!active) return;
            heldPointers.clear();
            pointerIntent = false;
            settleManual();
        };
        const keydown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
            if ((event.target as Element | null)?.closest?.('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"])')) return;
            if (
                ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(
                    event.key,
                )
            )
                interact();
        };
        viewport.addEventListener('scroll', scroll, { passive: true });
        viewport.addEventListener('wheel', interact, { passive: true });
        viewport.addEventListener('pointerdown', pointerdown, { passive: true });
        viewport.ownerDocument.addEventListener('pointerup', pointerend, { capture: true, passive: true });
        viewport.ownerDocument.addEventListener('pointercancel', pointerend, { capture: true, passive: true });
        viewport.addEventListener('scrollend', scrollend, { passive: true });
        view.addEventListener('blur', blur);
        viewport.addEventListener('keydown', keydown);
        // Content images and delayed loading placeholders can reposition a retained anchor.
        // A shorter viewport caused by adjacent controls is deliberately observation-only.
        const resize = new ResizeObserver((entries) => {
            if (!active || input.viewport.current !== viewport || input.content.current !== content) return;
            if (entries.some((entry) => entry.target === content)) {
                schedule();
            } else setShowBottom(away());
        });
        resize.observe(viewport);
        resize.observe(content);
        const mutation = new MutationObserver(() => {
            schedule();
        });
        mutation.observe(content, { childList: true, subtree: true, characterData: true });
        schedule();
        return () => {
            active = false;
            ++manualRevision;
            retention.clear();
            if (readerPosition.current === retention) readerPosition.current = null;
            history.current = null;
            if (frame) view.cancelAnimationFrame(frame);
            if (manualFrame) view.cancelAnimationFrame(manualFrame);
            if (manualIdle) view.clearTimeout(manualIdle);
            heldPointers.clear();
            resize.disconnect();
            mutation.disconnect();
            viewport.removeEventListener('scroll', scroll);
            viewport.removeEventListener('wheel', interact);
            viewport.removeEventListener('pointerdown', pointerdown);
            viewport.ownerDocument.removeEventListener('pointerup', pointerend, { capture: true });
            viewport.ownerDocument.removeEventListener('pointercancel', pointerend, { capture: true });
            viewport.removeEventListener('scrollend', scrollend);
            view.removeEventListener('blur', blur);
            viewport.removeEventListener('keydown', keydown);
        };
    }, [input.scope, input.enabled, input.anchorId, input.viewport, input.content, itemAttribute, selector]);
    return { showBottom, latest, releaseAnchor, captureHistoryAnchor };
}
