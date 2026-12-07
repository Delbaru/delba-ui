'use client';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import {
    visibilityClasses,
    buildClampStyle,
    createLayoutClasses,
    classes as cx,
    normalizeComponentState,
    splitBoxLayout,
    type WithRef,
} from '#core';
import { useInteractiveElement } from '#core/Element';
import type { Props } from './Text.types';
import { DEFAULT_TEXT_FONT, TEXT_ONLY_HOSTS, TEXT_PHRASING_HOSTS } from './Text.config';
import { resolveAnimation, resolveTextOnlyAnimation } from './animations/resolveAnimation';
import { isTextTimeline } from './animations/timeline';
import { useTextTimeline } from './animations/useTextTimeline';
import { resolvePlainTextContent, resolveTextContent } from './formatContent';
import styles from './Text.module.scss';

const c = createLayoutClasses();

function hasTextContent(value: ReactNode) {
    return value != null && value !== '' && value !== false;
}

function useRetainedText(children: ReactNode, collapse: ReturnType<typeof resolveCollapseOptions>) {
    const hasChildren = hasTextContent(children);
    const canCollapse = Boolean(collapse);
    const remember = canCollapse && collapse?.open !== false && hasChildren;
    const [previous, setPrevious] = useState<ReactNode>(
        canCollapse && hasChildren ? children : null,
    );

    // A cleared field error still needs a text node while its collapse animates out.
    useLayoutEffect(() => {
        if (!canCollapse) setPrevious(null);
        else if (remember) setPrevious(children);
    }, [canCollapse, children, remember]);

    return hasChildren ? children : canCollapse ? previous : null;
}

export function useText(input: WithRef<Props, HTMLElement>) {
    const {
        ref,
        as = 'div',
        new_tab,
        font: _font,
        format,
        children,
        required,
        rows,
        ellipsis,
        frontend,
        link_state,
        font_size: _fontSize,
        font_weight: _fontWeight,
        line_height: _lineHeight,
        font_family: _fontFamily,
        color: _color,
        text_transform: _textTransform,
        letter_spacing: _letterSpacing,
        text_align: _textAlign,
        white_space: _whiteSpace,
        state,
        className,
        style,
        ...props
    } = usePresetProps(input, {
        defaults: { font: DEFAULT_TEXT_FONT },
        nativeOnly: ['rows'],
    });
    const { animate, perspective_3d, parallax } = frontend?.motion ?? {};
    const collapse = resolveCollapseOptions(frontend?.collapse);
    const { box, rest } = splitBoxLayout(props);
    const hostTag = rest.href ? 'a' : as;
    const allowsPhrasing = TEXT_PHRASING_HOSTS.has(hostTag);
    const textOnly = TEXT_ONLY_HOSTS.has(hostTag);
    const textarea = hostTag === 'textarea';
    const retained = useRetainedText(children, collapse);
    const content = resolveTextContent(retained, format);
    const plainText = textOnly ? resolvePlainTextContent(content) : undefined;
    const timelineInput = isTextTimeline(animate?.appearance) ? animate.appearance : undefined;
    const timeline = useTextTimeline(timelineInput, plainText ?? content, allowsPhrasing);
    const animation =
        allowsPhrasing && !timelineInput ? resolveAnimation(animate, content) : undefined;
    const nativeText =
        plainText === undefined
            ? undefined
            : (timeline.finalText ?? resolveTextOnlyAnimation(animate, plainText));
    const staticText = !animation?.active;
    const clampStyle = buildClampStyle(rows);
    const count = clampStyle['--text-rows-d'];
    const staticClamp = count && clampStyle['--text-rows-m'] === count &&
        clampStyle['--text-rows-t'] === count ? styles['Clamp_' + count] : undefined;
    const popup = collapse?.open === false ? undefined : frontend?.popup;
    const element = useInteractiveElement({
        as,
        ref,
        refs: [timeline.ref],
        motion: {
            perspective_3d,
            parallax,
            animate: allowsPhrasing ? animate : { ...animate, idle: undefined },
        },
        popup,
        linkState: link_state,
        style: {
            ...(staticClamp ? {} : clampStyle),
            ...timeline.style,
            ...(timelineInput && hostTag === 'span' ? { display: 'inline-block' } : undefined),
        },
        className: cx(
            styles.Text,
            timeline.className,
            ...visibilityClasses(c, box.hide),
            staticText && required && styles.Required,
            staticText && (rows !== undefined
                ? staticClamp ?? styles.Clamp
                : ellipsis && styles.Ellipsis),
            className,
        ),
        root: {
            ...timeline.attrs,
            ...rest,
            newTab: new_tab,
            ...(textarea ? { defaultValue: rest.defaultValue ?? nativeText } : undefined),
            style,
            tabIndex:
                rest.tabIndex ??
                (popup && popup.preset !== 'tooltip' && !rest.href ? 0 : undefined),
        },
    });

    return {
        ...element,
        root: { ...element.root, state: normalizeComponentState(state) },
        collapse: collapse && { ...collapse, clip: true },
        visible: hasTextContent(retained),
        content,
        nativeText: textarea ? null : nativeText,
        timelineCounter: timeline.counter,
        Inner: animation?.Inner,
        animationOptions: animation?.options,
    };
}
