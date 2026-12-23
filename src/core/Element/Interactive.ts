'use client';

import Link from 'next/link';
import type { CSSProperties, ElementType, HTMLAttributes, Ref, SyntheticEvent } from 'react';
import { useLinkPrefetch, type LinkPrefetchProps } from '../../hooks/useLinkPrefetch';
import { resolveLinkProps, shouldUseNextLink } from '../base/link-utils';
import { classes as cx } from '../base/cn';
import type { StateLinkInput } from '../component-state';
import type { Options as PopupOptions, usePopup } from '../Popup/Popup';
import type { Options as SurfaceMotionOptions } from '../Motion';
import { useSurfaceAdmission } from '../Surface/Admission';
import { useElement } from './Element';
import { splitElementEvents, type EventLayer } from './Element.events';

export interface RootProps extends HTMLAttributes<HTMLElement>, LinkPrefetchProps {
    href?: string;
    target?: string;
    rel?: string;
    download?: string | boolean;
    newTab?: boolean;
    nofollow?: boolean;
    noreferrer?: boolean;
}

export interface PopupBinding {
    input: PopupOptions;
    state: ReturnType<typeof usePopup>;
}

export interface Options {
    root: RootProps;
    as?: ElementType;
    ref?: Ref<HTMLElement>;
    refs?: readonly (Ref<HTMLElement> | undefined)[];
    motion?: SurfaceMotionOptions;
    popup?: PopupBinding;
    disabled?: boolean;
    linkState?: StateLinkInput;
    style?: CSSProperties;
    tailStyle?: CSSProperties;
    className?: string;
    events?: readonly EventLayer[];
    afterEvents?: readonly EventLayer[];
}

export function useInteractiveElement({
    root, as = 'div', ref, refs = [], motion, popup: binding,
    disabled = false, linkState, style, tailStyle, className, events = [], afterEvents = [],
}: Options) {
    const admission = useSurfaceAdmission();
    const { href, target, rel, download, newTab, nofollow, noreferrer, prefetch, ...props } = root;
    const isLink = Boolean(href);
    const nextLink = isLink && shouldUseNextLink(href, newTab ? '_blank' : target, download);
    const prepare = useLinkPrefetch(prefetch, href, nextLink && !disabled);
    const popupInput = binding?.input;
    const popup = binding?.state;
    const { attributes, handlers } = splitElementEvents(props);
    const element = useElement({
        ref,
        refs: [...refs, popup?.anchor],
        motion: { ...motion, disabled },
        style: { ...style, ...props.style },
        tailStyle,
        linkState: disabled ? undefined : linkState,
        events: [
            { handlers: disabled ? { onClick: event => {
                event.preventDefault();
                event.stopPropagation();
            } } : {} },
            { handlers, cancelable: disabled ? ['onClick'] : false },
            ...events,
            { handlers: { onMouseEnter: prepare.onIntent, onFocus: prepare.onIntent } },
            { handlers: popup ? {
                onMouseEnter: popup.onMouseEnter, onMouseLeave: popup.onMouseLeave,
                onFocus: popup.onFocus, onBlur: popup.onBlur,
                onClick: popup.onClick, onKeyDown: popup.onKeyDown,
                onContextMenu: popup.onContextMenu,
                onPointerDown: popup.onPointerDown, onPointerMove: popup.onPointerMove,
                onPointerUp: popup.onPointerUp, onPointerCancel: popup.onPointerCancel,
            } : {}, cancelable: [
                'onClick', 'onKeyDown', 'onContextMenu',
                'onPointerDown', 'onPointerMove', 'onPointerUp', 'onPointerCancel',
            ] },
            ...afterEvents,
        ],
    });
    const isMenu = popupInput && popupInput.preset !== 'tooltip';
    // Native callbacks retain React semantics. Surface admission only gates the
    // composed event chain; it does not allocate or invoke a managed action.
    // The capability is stable across hide/reveal, so idle hosts do not subscribe.
    const admittedEvents = Object.fromEntries(Object.entries(element.events).map(([name, handler]) => [
        name,
        typeof handler === 'function' ? (event: SyntheticEvent<HTMLElement>) => {
            if (!admission.isActive()) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            // React dispatches the subtype belonging to this event name. The
            // heterogeneous map needs only its shared admission event contract.
            (handler as (event: SyntheticEvent<HTMLElement>) => void)(event);
        } : handler,
    ])) as typeof element.events;
    return {
        host: (isLink ? nextLink ? Link : 'a' : as) as ElementType,
        isLink,
        popup: popup?.popup ?? null,
        effects: element.effects,
        root: {
            ...attributes,
            ...resolveLinkProps({ href, target, rel, download, newTab, nofollow, noreferrer }),
            ...(nextLink ? { prefetch: prepare.prefetch } : undefined),
            ...(isLink && disabled ? {
                ...(!nextLink ? { href: undefined } : undefined),
                tabIndex: -1,
                'aria-disabled': true,
            } : undefined),
            ref: element.ref,
            className: cx(className, root.className, element.className),
            style: element.style,
            ...element.attributes,
            'data-ui-popup-trigger': popupInput ? '' : undefined,
            'aria-describedby': [root['aria-describedby'], popup?.describedBy].filter(Boolean).join(' ') || undefined,
            'aria-controls': root['aria-controls'] ?? popup?.controls,
            'aria-haspopup': root['aria-haspopup'] ?? (isMenu ? 'menu' as const : undefined),
            'aria-expanded': root['aria-expanded'] ?? (isMenu ? popup?.open : undefined),
            ...admittedEvents,
        },
    };
}
