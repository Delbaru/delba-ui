'use client';

import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

import { hoverMotionSource, type HoverTransformOptions } from '../core/base/hover-motion';

/** Only interaction state is imperative. CSS owns interpolation, interruption and reduced motion. */
export function useHoverTransform(
    options: HoverTransformOptions | undefined,
    origin?: { ref: RefObject<Element | null>; key?: unknown },
) {
    const nodeRef = useRef<HTMLElement | SVGElement | null>(null);
    const optionsRef = useRef(options);
    optionsRef.current = options;
    const originRef = useRef(origin);
    originRef.current = origin;
    const cleanupRef = useRef<(() => void) | undefined>(undefined);

    const connect = useCallback(() => {
        cleanupRef.current?.();
        cleanupRef.current = undefined;
        const node = nodeRef.current;
        const config = optionsRef.current;
        if (!node || !config) return;
        const source = hoverMotionSource(originRef.current?.ref.current ?? node, config.source);
        if (!source) return;
        let hovered = source.matches(':hover') && source.ownerDocument.defaultView?.matchMedia('(hover: hover)').matches === true;
        let focused = source.contains(source.ownerDocument.activeElement);
        const sync = () => {
            const disabled = source.matches(':disabled') || node.matches(':disabled') || node.closest('[aria-disabled="true"], [disabled], [inert]') !== null;
            node.toggleAttribute('data-hover-active', !disabled && (hovered || focused));
        };
        const enter = (event: Event) => {
            if ('pointerType' in event && event.pointerType === 'touch') return;
            hovered = true;
            sync();
        };
        const leave = () => { hovered = false; sync(); };
        const focusIn = () => { focused = true; sync(); };
        const focusOut = (event: Event) => {
            const related = (event as FocusEvent).relatedTarget;
            focused = related != null && typeof (related as Node).nodeType === 'number' && source.contains(related as Node);
            sync();
        };
        source.addEventListener('pointerenter', enter);
        source.addEventListener('pointerleave', leave);
        source.addEventListener('pointercancel', leave);
        source.addEventListener('focusin', focusIn);
        source.addEventListener('focusout', focusOut);
        const Observer = source.ownerDocument.defaultView?.MutationObserver;
        const observer = Observer ? new Observer(sync) : undefined;
        for (let ancestor: Element | null = node; ancestor; ancestor = ancestor.parentElement) {
            observer?.observe(ancestor, { attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'inert'] });
        }
        sync();
        cleanupRef.current = () => {
            source.removeEventListener('pointerenter', enter);
            source.removeEventListener('pointerleave', leave);
            source.removeEventListener('pointercancel', leave);
            source.removeEventListener('focusin', focusIn);
            source.removeEventListener('focusout', focusOut);
            observer?.disconnect();
            node.removeAttribute('data-hover-active');
        };
    }, []);

    const setHoverNode = useCallback((node: HTMLElement | SVGElement | null) => {
        cleanupRef.current?.();
        cleanupRef.current = undefined;
        nodeRef.current = node;
        connect();
    }, [connect]);

    useLayoutEffect(() => {
        connect();
        return () => cleanupRef.current?.();
    }, [connect, options?.source, Boolean(options), origin?.ref, origin?.key]);

    return setHoverNode;
}
