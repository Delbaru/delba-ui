'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useRef } from 'react';
import {
    boxLayout,
    visibilityClasses,
    containerClass,
    createLayoutClasses,
    classes as cx,
    resolveResponsive,
    splitBoxLayout,
    stateProps,
    type WithRef,
} from '#core';
import { useInteractiveElement } from '#core/Element';
import { useAsyncContent } from '../../core/Async/Async';
import { formSurfaceEvents } from '../../core/Form/Surface';
import { useScrollSurface } from '#core/Scroll';
import { scrollFadeClass } from '../../core/Scroll/ScrollFade';
import { resolvePopupOptions } from '../../core/Popup/Popup';
import { resolveContentAnimate } from '../../hooks/contentMotion';
import { useContentMotion } from '../../hooks/useContentMotion';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import type { Props } from './Flex.types';
import styles from './Flex.module.scss';

const c = createLayoutClasses();

export function useFlex(input: WithRef<Props, HTMLElement>) {
    const {
        ref,
        as = 'div',
        children,
        frontend,
        className,
        style,
        display,
        gap: _gap,
        row_gap: _rowGap,
        column_gap: _columnGap,
        dir: _dir,
        justify: _justify,
        align: _align,
        wrap: _wrap,
        container,
        state,
        track_interaction,
        onInteractionChange,
        motion_scope,
        scroll_fade,
        link_state,
        new_tab,
        ...props
    } = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const motion = frontend?.motion;
    const animate = motion?.animate;
    const scroll = useScrollSurface(frontend?.scroll);
    // Computed scroll defaults keep their ordinary utility priority. Authored
    // properties, including null bands, replace the entire corresponding default.
    const scrollLayout = scroll?.layout && Object.fromEntries(
        Object.entries(scroll.layout).filter(([key]) => !Object.hasOwn(box, key)),
    );
    const collapseOptions = resolveCollapseOptions(frontend?.collapse);
    const popup = resolvePopupOptions(collapseOptions?.open === false ? undefined : frontend?.popup);
    const asyncContent = useAsyncContent(frontend?.async, children);
    const contentMotion = useContentMotion({
        ...resolveContentAnimate(animate?.change),
        children: asyncContent.children,
        onAnimationEnd: rest.onAnimationEnd,
    });
    const interactionRef = useRef<HTMLElement>(null);
    const form = formSurfaceEvents(frontend?.form, as === 'form' && !rest.href, rest.onSubmit);
    const selectable = frontend?.selectable;
    const fade = scroll?.fade ?? scroll_fade;
    const element = useInteractiveElement({
        as,
        ref,
        refs: [contentMotion.ref, interactionRef, scroll?.ref],
        motion,
        popup,
        linkState: link_state,
        style: scroll?.style,
        tailStyle: contentMotion.style,
        className: cx(
            styles.Flex,
            containerClass(container),
            ...(scrollLayout ? boxLayout(c, scrollLayout) : []),
            ...visibilityClasses(c, box.hide),
            scrollFadeClass(fade === true ? 'y' : fade),
            scroll?.className,
            contentMotion.className,
            className,
        ),
        root: {
            ...rest,
            newTab: new_tab,
            style,
            onSubmit: form.onSubmit,
            onAnimationEnd: contentMotion.onAnimationEnd,
            tabIndex:
                rest.tabIndex ??
                (selectable || (popup && popup.preset !== 'tooltip') ? 0 : undefined),
            'aria-busy': rest['aria-busy'] ?? asyncContent.busy,
            'aria-selected': rest['aria-selected'] ?? selectable?.checked,
        },
        events: [
            {
                handlers: {
                    onMouseDown: selectable?.onMouseDown,
                    onClick: selectable?.onClick,
                },
            },
        ],
        afterEvents: [
            {
                handlers: {
                    onKeyDown: selectable?.onKeyDown,
                },
                cancelable: true,
            },
            {
                handlers: { onKeyDown: form.onKeyDown },
                cancelable: true,
            },
        ],
    });
    const collapseLayout =
        !display ||
        resolveResponsive(display).some((value) => value === null || value === 'flex' || value === 'inline_flex');
    return {
        host: element.host,
        html: rest.dangerouslySetInnerHTML != null,
        effects: element.effects,
        children: contentMotion.children,
        scope: { ...frontend, smooth: scroll?.scope },
        root: (active: boolean) => ({
            ...element.root,
            ...stateProps(state, track_interaction && active && 'interacting'),
            'data-ui-collapse-layout': collapseLayout ? '' : undefined,
            'data-motion-scope': motion_scope ? '' : undefined,
            'data-scroll-axis':
                scroll?.axis ?? (rest as { 'data-scroll-axis'?: string })['data-scroll-axis'],
            'data-scroll-preset':
                scroll?.preset ?? (rest as { 'data-scroll-preset'?: string })['data-scroll-preset'],
            'data-ui-collection': frontend?.collection?.domId,
            'data-ui-collection-item': selectable?.collectionId,
            'data-ui-collection-key': selectable?.key,
            'data-ui-selectable': selectable ? '' : undefined,
            'data-ui-form-scope': frontend?.form ? '' : undefined,
        }),
        frame: {
            popup: element.popup,
            interaction:
                track_interaction || onInteractionChange
                    ? {
                          target: interactionRef,
                          onChange: onInteractionChange,
                      }
                    : undefined,
            collapse: collapseOptions && {
                ...collapseOptions,
                ref: undefined,
                clip: box.min_h != null,
                handleRef: collapseOptions.ref,
            },
        },
    };
}
