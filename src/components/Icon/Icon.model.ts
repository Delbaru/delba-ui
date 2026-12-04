'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import type { CSSProperties } from 'react';
import {
    boxLayout,
    visibilityClasses,
    createLayoutClasses,
    classes as cx,
    splitBoxLayout,
    splitRootDomProps,
    stateProps,
    type WithRef,
} from '#core';
import { useElement, type Events as ElementEvents } from '#core/Element';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import { resolvePopupOptions, usePopup } from '../../core/Popup/Popup';
import { ICON_FRAME_LAYOUT, iconStyles } from './Icon.config';
import type { Props } from './Icon.types';
import { parseAspectRatio } from './svg';
import { useIconSources } from './useIconSources';
import styles from './Icon.module.scss';

const classes = createLayoutClasses();
type IconVisualNode = HTMLElement | SVGSVGElement;

export function useIcon(input: WithRef<Props, SVGSVGElement>) {
    const props = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const {
        ref,
        src,
        name,
        component,
        hover,
        href,
        target,
        rel,
        frontend,
        id,
        role,
        tabIndex,
        className,
        style,
        rotate,
        color,
        fill,
        stroke,
        stroke_width,
        state,
        root_w,
        root_h,
        root_min_w,
        root_max_w,
        root_min_h,
        root_max_h,
        root_r,
        root_tlr,
        root_trr,
        root_brr,
        root_blr,
        root_class_name,
        root_bg,
        link_state,
        onClick,
        onMouseEnter,
        onMouseLeave,
        onMouseMove,
        onMouseDown,
        onMouseUp,
        onKeyDown,
        onKeyUp,
        onFocus,
        onBlur,
        'aria-label': label,
        'aria-describedby': describedBy,
        'aria-disabled': ariaDisabled,
        'data-point-events': pointEvents,
        ...native
    } = rest;
    const collapse = resolveCollapseOptions(frontend?.collapse);
    const motion = frontend?.motion;
        const animate = motion?.animate;
    const {
        w,
        min_w,
        max_w,
        h,
        min_h,
        max_h,
        r,
        tlr,
        trr,
        brr,
        blr,
        m,
        mt,
        mr,
        mb,
        ml,
        grow,
        border,
        border_color,
        border_style,
        border_width,
        border_top,
        border_right,
        border_bottom,
        border_left,
        ...remainingBox
    } = box;
    const { rootProps, elementProps } = splitRootDomProps(native);
    const sources = useIconSources({
        src,
        name,
        component,
        hover,
        normalizePaint: fill != null || stroke != null || stroke_width != null,
    });
    const iconRadius = {
        r,
        tlr,
        trr,
        brr,
        blr,
    };
    const frameLayout = {
        w: root_w,
        min_w: root_min_w,
        max_w: root_max_w,
        h: root_h,
        min_h: root_min_h,
        max_h: root_max_h,
        bg: root_bg,
        border,
        border_color,
        border_style,
        border_width,
        border_top,
        border_right,
        border_bottom,
        border_left,
        r: root_r ?? r,
        tlr: root_tlr ?? tlr,
        trr: root_trr ?? trr,
        brr: root_brr ?? brr,
        blr: root_blr ?? blr,
    };
    const hoverEffect = animate?.hover && animate.hover.effect;
    const idleEffect = animate?.idle && animate.idle.effect;
    const frameMotion = Boolean(
        animate?.appearance ||
            hoverEffect === 'transform' ||
            hoverEffect === 'rise' ||
            idleEffect === 'glow',
    );
    const hasFrame =
        frameMotion ||
        root_class_name !== undefined ||
        Object.values(frameLayout).some((value) => value !== undefined);
    const glyphIsVisual = !hasFrame && !sources.hasHover;
    const hasLink = Boolean(href);
    const { paint, rotation, strokeWidths } = iconStyles.resolve({
        rotate,
        stroke_width,
        // Plain glyphs and stacks receive their color from the compiler.
        // Frame/link paint remains a separate native surface channel.
        color: hasFrame || hasLink ? color : undefined,
        fill,
        stroke,
    });
    const popupOptions = collapse?.open === false ? undefined : frontend?.popup;
    const standalonePopup = resolvePopupOptions(hasLink ? undefined : popupOptions);
    const popup = usePopup(standalonePopup);
    const focusAttrs = {
        id,
        role,
        tabIndex,
        'aria-label': label,
        'aria-disabled': ariaDisabled,
        'aria-describedby': describedBy,
    };
    const standaloneFocus = !hasLink
        ? {
              ...focusAttrs,
              tabIndex: tabIndex ?? (standalonePopup ? 0 : undefined),
              'data-ui-popup-trigger': standalonePopup ? '' : undefined,
              'aria-describedby':
                  [describedBy, popup.describedBy].filter(Boolean).join(' ') || undefined,
          }
        : undefined;
    // The tooltip preset only uses positioning, containment and focus APIs shared by HTML and SVG.
    const tooltipEvents: ElementEvents<IconVisualNode> = standalonePopup
        ? {
              onMouseEnter: popup.onMouseEnter,
              onMouseLeave: popup.onMouseLeave,
              onFocus: popup.onFocus,
              onBlur: popup.onBlur,
          }
        : {};
    const visualStyle = { ...strokeWidths, ...rotation, ...style } as CSSProperties;
    const element = useElement<IconVisualNode>({
        ref: glyphIsVisual ? ref : undefined,
        refs: [standalonePopup ? popup.anchor : undefined],
        motion: { ...motion, animate: hasFrame ? animate : undefined },
        style: hasFrame ? undefined : glyphIsVisual ? { ...paint, ...visualStyle } : visualStyle,
        linkState: link_state,
        events: [
            {
                handlers: {
                    onClick,
                    onMouseEnter,
                    onMouseLeave,
                    onMouseMove,
                    onMouseDown,
                    onMouseUp,
                    onKeyDown,
                    onKeyUp,
                    onFocus: hasLink ? undefined : onFocus,
                    onBlur: hasLink ? undefined : onBlur,
                },
            },
            { handlers: tooltipEvents },
        ],
    });
    const visualRoot = {
        ...rootProps,
        ...standaloneFocus,
        ...stateProps(state),
        ...element.attributes,
        ...element.events,
        'data-point-events': pointEvents,
        'data-icon-root': 'true',
        style: element.style,
    };
    // A plain glyph/stack is the compiler destination. Frames and links keep
    // their separate geometry channels below.
    const iconLayout = hasFrame || hasLink
        ? boxLayout(classes, {
              w,
              min_w,
              max_w,
              h,
              min_h,
              max_h,
              m,
              mt,
              mr,
              mb,
              ml,
              ...iconRadius,
              grow: hasFrame ? undefined : grow,
          })
        : visibilityClasses(classes, box.hide);
    const glyph = {
        ...sources.base,
        fill,
        ref: glyphIsVisual ? element.ref : ref,
        hiddenUntilReady: sources.hasHover,
        svgProps: sources.hasHover
            ? {
                  ...elementProps,
                  'data-icon-layer': 'default',
                  style: paint,
              }
            : {
                  ...elementProps,
                  ...(glyphIsVisual ? visualRoot : stateProps(state)),
                  'data-point-events': pointEvents,
                  'data-icon-root': 'true',
                  style: glyphIsVisual ? element.style : { ...paint, ...visualStyle },
                  className: cx(...iconLayout, className, glyphIsVisual && element.className),
              },
    };
    const aspectRatio = parseAspectRatio(
        sources.base.fetched.viewBox || elementProps.viewBox || sources.hover.fetched.viewBox,
    );
    const stack = sources.hasHover
        ? {
              root: {
                  ...(hasFrame ? stateProps(state) : visualRoot),
                  'data-point-events': pointEvents,
                  'data-icon-root': 'true',
                  'data-icon-stack': 'true',
                  ref: !hasFrame ? element.ref : undefined,
                  style: { aspectRatio, ...(hasFrame ? visualStyle : element.style) },
                  className: cx(
                      styles.Icon,
                      ...iconLayout,
                      className,
                      !hasFrame && element.className,
                  ),
              },
              glyph: {
                  ...sources.hover,
                  fill,
                  hiddenUntilReady: true,
                  svgProps: {
                      'data-icon-layer': 'hover',
                      style: paint,
                      'aria-hidden': true as const,
                  },
              },
          }
        : undefined;
    const frame = hasFrame
        ? {
              ...visualRoot,
              ref: element.ref,
              className: cx(
                  styles.Frame,
                  ...boxLayout(classes, { ...frameLayout, grow }),
                  ...classes.value('display', ICON_FRAME_LAYOUT.display),
                  ...classes.value('align', ICON_FRAME_LAYOUT.align),
                  ...classes.value('justify', ICON_FRAME_LAYOUT.justify),
                  root_class_name,
                  element.className,
              ),
          }
        : undefined;
    const link = href
        ? {
              popup: popupOptions,
              root: {
                  ...focusAttrs,
                  href,
                  target,
                  onFocus,
                  onBlur,
                  rel: rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined),
                  'data-point-events': pointEvents,
                  className: cx(...boxLayout(classes, remainingBox)),
              },
          }
        : undefined;

    return {
        glyph,
        stack,
        frame,
        link,
        effects: element.effects,
        popup: popup.popup,
        collapse: collapse && {
            ...collapse,
            as: 'span' as const,
            inline: true,
            axis: collapse.axis ?? ('column' as const),
        },
        hasSource: sources.base.source.kind !== 'empty',
        change: animate?.change,
        identity: sources.identity,
        ready: sources.ready,
    };
}
