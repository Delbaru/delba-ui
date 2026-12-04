'use client';

import type { CSSProperties, Ref } from 'react';
import { stateLinkProps, type StateLinkInput } from '../component-state';
import { useMergedRefs } from '../useMergedRefs';
import { useSurfaceMotion, type Options as SurfaceMotionOptions } from '../Motion';
import { composeElementEvents, type EventLayer, type Events } from './Element.events';

export interface Options<T extends HTMLElement | SVGElement = HTMLElement> {
    ref?: Ref<T>;
    beforeRefs?: readonly (Ref<T> | undefined)[];
    refs?: readonly (Ref<T> | undefined)[];
    motion?: SurfaceMotionOptions;
    style?: CSSProperties;
    tailStyle?: CSSProperties;
    beforeEvents?: EventLayer<T>;
    events?: readonly EventLayer<T>[];
    linkState?: StateLinkInput;
}

export function useElement<T extends HTMLElement | SVGElement = HTMLElement>(options: Options<T>) {
    const motion = useSurfaceMotion(options.motion ?? {});
    const ref = useMergedRefs<T>(
        ...(options.beforeRefs ?? []),
        motion.setMotionNode,
        ...(options.refs ?? []),
        options.ref,
    );
    const layers: EventLayer<T>[] = [
        ...(options.beforeEvents ? [options.beforeEvents] : []),
        { handlers: (motion.motionHandlers ?? {}) as Events<T> },
        ...(options.events ?? []),
    ];
    return {
        ref,
        attributes: motion.revealAttrs,
        className: motion.motionClassName,
        effects: motion.effects,
        style: { ...motion.motionStyle, ...options.style, ...options.tailStyle },
        events: stateLinkProps(options.linkState, composeElementEvents(layers) as Parameters<typeof stateLinkProps>[1]) as Events<T> & { 'data-link-targets'?: string },
    };
}
