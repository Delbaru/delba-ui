'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { MOTION_END_BUFFER_MS, prefersReducedMotion, readMotionMs } from '#core';

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const focusOrigins = new WeakMap<HTMLElement, HTMLElement[]>();
function focusStops(scope: Element): HTMLElement[] {
    return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (node) =>
            node.tabIndex >= 0 &&
            node.getClientRects().length > 0 &&
            node.ownerDocument.defaultView?.getComputedStyle(node).visibility !== 'hidden' &&
            !node.closest('[hidden], [inert], [aria-hidden="true"]'),
    );
}

function restoreOrigin(candidates: HTMLElement[]) {
    const target = candidates.find(
        (node) => node.isConnected && !node.closest('[hidden], [inert], [aria-hidden="true"]'),
    );
    modalFocus.restore(target ?? null);
}

const modalFocus = {
    dialogs(document: Document) {
        return [
            ...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'),
        ].filter((dialog) => !dialog.closest('[aria-hidden="true"], [inert]'));
    },
    restore(target: HTMLElement | null) {
        if (!target?.isConnected || target.closest('[hidden], [inert], [aria-hidden="true"]'))
            return;
        const active = modalFocus.dialogs(target.ownerDocument);
        const dialog = target.closest<HTMLElement>('[role="dialog"][aria-modal="true"]');
        if (dialog ? active.at(-1) === dialog : active.length === 0)
            target.focus({ preventScroll: true });
    },
    trap(
        event: globalThis.KeyboardEvent,
        panel: HTMLElement,
        escape: boolean,
        close: () => void,
        ignoreWithin?: string,
    ) {
        if (
            event.defaultPrevented ||
            !['Tab', 'Escape'].includes(event.key) ||
            panel.closest('[aria-hidden="true"]')
        )
            return;
        if (modalFocus.dialogs(panel.ownerDocument).at(-1) !== panel) return;
        const fullscreen = panel.ownerDocument.fullscreenElement;
        const scope = fullscreen && panel.contains(fullscreen) ? fullscreen : panel;
        const current = panel.ownerDocument.activeElement;
        if (ignoreWithin && current instanceof Element && current.closest(ignoreWithin)) return;
        if (event.key === 'Escape') {
            if (fullscreen) return;
            if (escape && !event.defaultPrevented) {
                event.preventDefault();
                close();
            }
            return;
        }
        const stops = focusStops(scope);
        const first = stops[0];
        const last = stops.at(-1);
        const withinStops = stops.some((node) => node === current);
        const atBoundary = event.shiftKey ? current === first : current === last;
        if (!first || !last || !withinStops || atBoundary) {
            event.preventDefault();
            (event.shiftKey ? (last ?? panel) : (first ?? panel)).focus();
        }
    },
};

interface ModalSurfaceState {
    panel: RefObject<HTMLElement | null>;
    open: boolean;
    active: boolean;
    closing: boolean;
    suspended: boolean;
    escape: boolean;
    ignoreWithin?: string;
    close(): void;
    exitAfter(duration: number): void;
}

/** Owns dialog focus, confirmed-close restoration, and the visible transition lifecycle. */
export function useDialogLifecycle({
    panel,
    open,
    active,
    closing,
    suspended,
    escape,
    ignoreWithin,
    close,
    exitAfter,
}: ModalSurfaceState) {
    const origins = useRef<HTMLElement[]>([]);
    const captured = useRef(false);
    const activeRef = useRef(active);
    const closeRef = useRef(close);
    const exitRef = useRef(exitAfter);
    activeRef.current = active;
    closeRef.current = close;
    exitRef.current = exitAfter;

    useLayoutEffect(() => {
        const node = panel.current;
        const document = node?.ownerDocument;
        const view = document?.defaultView;
        if (!open || !active || !node || !document || !view) return;
        // Separate providers share the document. A background resume does not
        // capture or move foreground focus, but keeps a listener ready for when
        // that other provider closes; the trap checks the foreground dynamically.
        if (modalFocus.dialogs(document).at(-1) === node) {
            if (!captured.current) {
                const current = document.activeElement;
                const previous = current instanceof view.HTMLElement ? current : null;
                const parent = previous?.closest<HTMLElement>('[role="dialog"]');
                origins.current = previous
                    ? [previous, ...(parent ? (focusOrigins.get(parent) ?? []) : [])]
                    : [];
                focusOrigins.set(node, origins.current);
                captured.current = true;
            }
            if (!node.contains(document.activeElement))
                (focusStops(node)[0] ?? node).focus({ preventScroll: true });
        }
        const trap = (event: globalThis.KeyboardEvent) =>
            modalFocus.trap(event, node, escape, () => closeRef.current(), ignoreWithin);
        document.addEventListener('keydown', trap);
        return () => document.removeEventListener('keydown', trap);
    }, [active, escape, ignoreWithin, open, panel]);

    useLayoutEffect(() => {
        if (open || suspended || !closing || !captured.current) return;
        restoreOrigin(origins.current);
        origins.current = [];
        captured.current = false;
    }, [open, active, closing, suspended]);

    useEffect(
        () => () => {
            if (!activeRef.current || !captured.current) return;
            const candidates = origins.current;
            // Several stacked dialogs may be removed in one commit; wait for their DOM removal.
            queueMicrotask(() => restoreOrigin(candidates));
        },
        [],
    );

    useLayoutEffect(() => {
        const node = panel.current;
        const view = node?.ownerDocument.defaultView;
        if (!closing || !node || !view) return;
        const overlay = node.previousElementSibling;
        const duration = prefersReducedMotion()
            ? 0
            : Math.max(
                  readMotionMs(node),
                  readMotionMs(node, 'animation'),
                  overlay instanceof view.HTMLElement ? readMotionMs(overlay) : 0,
              );
        exitRef.current(duration + MOTION_END_BUFFER_MS);
    }, [closing, panel]);

    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLElement>) => {
            if (event.key !== 'Escape' || event.defaultPrevented || !escape || !activeRef.current)
                return;
            const node = panel.current;
            if (node?.ownerDocument.fullscreenElement) return;
            if (
                ignoreWithin &&
                event.target instanceof Element &&
                event.target.closest(ignoreWithin)
            )
                return;
            event.preventDefault();
            closeRef.current();
        },
        [escape, ignoreWithin, panel],
    );

    return { onKeyDown };
}
