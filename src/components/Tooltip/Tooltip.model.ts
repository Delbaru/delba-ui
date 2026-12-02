'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import {
    cx,
    createLayoutClasses,
    splitBoxLayout,
    stateProps,
    visibilityClasses,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import { TOOLTIP_DEFAULTS } from './Tooltip.config';
import type { TooltipProps } from './Tooltip.types';
import styles from './Tooltip.module.scss';

const classes = createLayoutClasses();

export function useTooltipSurface(input: WithRef<TooltipProps, HTMLElement>) {
    const {
        ref,
        portalNode,
        style,
        placement,
        active,
        className,
        id,
        surface = TOOLTIP_DEFAULTS.surface,
        as = TOOLTIP_DEFAULTS.as,
        children,
        state,
        ...props
    } = usePresetProps(input);
    const { box } = splitBoxLayout(props);
    const element = useElement({ ref, style });

    return {
        host: as,
        root: {
            ref: element.ref,
            id,
            className: cx(
                styles.Tooltip,
                surface && styles.surface,
                ...visibilityClasses(classes, box.hide),
                className,
            ),
            style: element.style,
            role: 'tooltip' as const,
            'aria-hidden': !active,
            'data-placement': placement,
            ...stateProps(state, active && 'active'),
        },
        children,
        portalNode,
    };
}
