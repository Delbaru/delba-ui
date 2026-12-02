'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useRef } from 'react';
import {
    visibilityClasses,
    containerClass,
    createLayoutClasses,
    cx,
    splitBoxLayout,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import type { GridProps } from './Grid.types';
import styles from './Grid.module.scss';

const c = createLayoutClasses();

export function useGrid(input: WithRef<GridProps, HTMLDivElement>) {
    const {
        ref,
        children,
        collapse,
        className,
        style,
        columns,
        rows,
        gap,
        rowGap,
        columnGap,
        perspective3d,
        parallax,
        animate,
        justifyItems: _justifyItems,
        alignItems: _alignItems,
        alignContent: _alignContent,
        autoFlow: _autoFlow,
        areas,
        items,
        renderItem,
        container,
        linkState,
        ...props
    } = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const hostRef = useRef<HTMLDivElement>(null);
    const element = useElement({
        ref,
        refs: [hostRef],
        motion: { perspective3d, parallax, animate },
        style: { gridTemplateAreas: areas?.map((row) => `"${row}"`).join(' '), ...style },
        linkState,
        events: [{ handlers: rest }],
    });
    const change = animate?.change;

    return {
        root: {
            ref: element.ref,
            className: cx(
                styles.Grid,
                element.className,
                change && styles.Layout,
                containerClass(container),
                ...visibilityClasses(c, box.hide),
                className,
            ),
            style: element.style,
            'data-ui-collapse-layout': '',
            ...element.attributes,
            ...rest,
            ...element.events,
        },
        effects: element.effects,
        collapse: collapse && { ...collapse, clip: box.minH != null },
        layout: change && {
            host: hostRef,
            options: change,
            layoutKey: JSON.stringify([columns, rows, gap, rowGap, columnGap, areas, className]),
        },
        children,
        items,
        renderItem,
    };
}
