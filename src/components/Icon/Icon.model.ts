'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { resolvePresetValues } from '../../core/Preset/PresetResolver';
import { useRef, type CSSProperties } from 'react';
import {
    boxLayout,
    visibilityClasses,
    createLayoutClasses,
    classes as cx,
    splitBoxLayout,
    splitRootDomProps,
    stateProps,
    useMergedRefs,
    type WithRef,
} from '#core';
import { useElement, type Events as ElementEvents } from '#core/Element';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import { resolvePopupOptions, usePopup } from '../../core/Popup/Popup';
import { ICON_FRAME_LAYOUT, ICON_GLYPH_SIZE_KEYS, ICON_SURFACE_KEYS, ICON_LINK_LAYOUT_KEYS, ICON_NON_LINK_LAYOUT_KEYS, iconStyles } from './Icon.config';
import type { Props } from './Icon.types';
import { parseAspectRatio } from './svg';
import { useIconSources } from './useIconSources';
import styles from './Icon.module.scss';
import { useHoverTransform } from '../../hooks/useHoverTransform';
import { motionTimeCss } from '../../core/base/timing';

const classes = createLayoutClasses();
type IconVisualNode = HTMLElement | SVGSVGElement;

export function useIcon(input: WithRef<Props, SVGSVGElement>) {
    const props = resolvePresetValues(input);
    const sizeInput: WithRef<Props, SVGSVGElement> = {
        ...input,
        className: undefined,
        style: undefined,
        preset: input.preset ? { ...input.preset, style: undefined } : undefined,
    };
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
        className: _className,
        style: _style,
        rotate,
        flip_y,
        color: _color,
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
        r,
        tlr,
        trr,
        brr,
        blr,
        border,
        border_color,
        border_style,
        border_width,
        border_top,
        border_right,
        border_bottom,
        border_left,
    } = box;
    const { rootProps, elementProps } = splitRootDomProps(native);
    const sources = useIconSources({
        src,
        name,
        component,
        hover,
        normalizePaint: fill != null || stroke != null || stroke_width != null,
    });
    const frameLayout = {
        w: root_w,
        min_w: root_min_w,
        max_w: root_max_w,
        h: root_h,
        min_h: root_min_h,
        max_h: root_max_h,
        bg: root_bg,
        r: root_r,
        tlr: root_tlr,
        trr: root_trr,
        brr: root_brr,
        blr: root_blr,
    };
    // Ordinary decoration is delivered by the surface Preset plan. It can
    // require a frame without being emitted again as native utility classes.
    const frameDecoration = {
        border,
        border_color,
        border_style,
        border_width,
        border_top,
        border_right,
        border_bottom,
        border_left,
        r,
        tlr,
        trr,
        brr,
        blr,
    };
    const hoverEffect = animate?.hover && animate.hover.effect;
    const slide = animate?.hover && animate.hover.effect === 'slide' ? animate.hover : undefined;
    const hasStack = sources.hasHover || Boolean(slide);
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
        Object.values(frameLayout).some((value) => value !== undefined) ||
        Object.values(frameDecoration).some((value) => value !== undefined);
    const glyphIsVisual = !hasFrame && !hasStack;
    const hasLink = Boolean(href);
    // One visual host gets one complete program. Only a real frame separates
    // surface styling from glyph dimensions; splitting a plain SVG wastes classes.
    const surface = usePresetProps(input, {
        nativeOnly: [
            ...(hasFrame ? ICON_GLYPH_SIZE_KEYS : []),
            ...(hasLink ? ICON_LINK_LAYOUT_KEYS : []),
        ],
    });
    const glyphSize = usePresetProps(hasFrame ? sizeInput : {}, { nativeOnly: ICON_SURFACE_KEYS });
    const linkLayout = usePresetProps(hasLink ? sizeInput : {}, { nativeOnly: ICON_NON_LINK_LAYOUT_KEYS });
    const surfaceClassName = surface.className;
    const hoverOrigin = useRef<IconVisualNode | null>(null);
    const linkOrigin = useRef<HTMLElement | null>(null);
    const slideRef = useHoverTransform(slide ? { effect: 'transform', source: slide.source } : undefined, {
        ref: hasLink ? linkOrigin : hoverOrigin,
        key: `${hasFrame}:${hasLink}`,
    });
    const { paint, rotation, strokeWidths } = iconStyles.resolve({
        rotate,
        stroke_width,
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
    const visualStyle = { ...strokeWidths, ...rotation, ...glyphSize.style } as CSSProperties;
    const element = useElement<IconVisualNode>({
        ref: glyphIsVisual ? ref : undefined,
        refs: [standalonePopup ? popup.anchor : undefined, !hasLink ? hoverOrigin : undefined],
        motion: { ...motion, animate: hasFrame ? animate : undefined },
        style: hasFrame ? surface.style : { ...surface.style, ...paint, ...visualStyle },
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
    const stackRef = useMergedRefs<IconVisualNode>(!hasFrame ? element.ref : undefined, slideRef);
    // Surface paint/states and glyph dimensions have independent Preset plans.
    const visibility = visibilityClasses(classes, box.hide);
    const glyph = {
        ...sources.base,
        fill,
        ref: glyphIsVisual ? element.ref : ref,
        hiddenUntilReady: hasStack,
        svgProps: hasStack
            ? {
                  ...elementProps,
                  'data-icon-layer': 'default',
                  'data-icon-flip-y': flip_y || undefined,
                  style: { ...paint, ...rotation },
              }
            : {
                  ...elementProps,
                  ...(glyphIsVisual ? visualRoot : stateProps(state)),
                  'data-point-events': pointEvents,
                  'data-icon-root': 'true',
                  'data-icon-flip-y': flip_y || undefined,
                  style: glyphIsVisual ? element.style : { ...paint, ...visualStyle },
                  className: cx(glyphSize.className, !hasFrame && cx(...visibility, surfaceClassName), glyphIsVisual && element.className),
              },
    };
    const aspectRatio = parseAspectRatio(
        sources.base.fetched.viewBox || elementProps.viewBox || sources.hover.fetched.viewBox,
    );
    const stack = hasStack
        ? {
              root: {
                  ...(hasFrame ? stateProps(state) : visualRoot),
                  'data-point-events': pointEvents,
                  'data-icon-root': 'true',
                  'data-icon-stack': 'true',
                  'data-icon-slide': slide ? slide.direction ?? 'up' : undefined,
                  'data-icon-hover-source': sources.hasHover ? 'true' : undefined,
                  ref: stackRef,
                  style: {
                      aspectRatio,
                      ...(hasFrame ? visualStyle : element.style),
                      ...(slide ? { '--icon-slide-duration': slide.duration === undefined ? 'var(--t-d-normal)' : motionTimeCss(slide.duration) } : {}),
                  } as CSSProperties,
                  className: cx(
                      styles.Icon,
                      glyphSize.className,
                      !hasFrame && cx(...visibility),
                      !hasFrame && surfaceClassName,
                      !hasFrame && element.className,
                  ),
              },
              glyph: {
                  ...(sources.hasHover ? sources.hover : sources.base),
                  fill,
                  hiddenUntilReady: true,
                  svgProps: {
                      'data-icon-layer': 'hover',
                      'data-icon-flip-y': flip_y || undefined,
                      style: { ...paint, ...rotation },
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
                  ...visibility,
                  ...boxLayout(classes, frameLayout),
                  ...classes.value('display', ICON_FRAME_LAYOUT.display),
                  ...classes.value('align', ICON_FRAME_LAYOUT.align),
                  ...classes.value('justify', ICON_FRAME_LAYOUT.justify),
                  root_class_name,
                  surfaceClassName,
                  element.className,
              ),
          }
        : undefined;
    const link = href
        ? {
              popup: popupOptions,
              originRef: linkOrigin,
              root: {
                  ...focusAttrs,
                  href,
                  target,
                  onFocus,
                  onBlur,
                  rel: rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined),
                  'data-point-events': pointEvents,
                  ...stateProps(state),
                  className: linkLayout.className,
                  style: linkLayout.style,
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
