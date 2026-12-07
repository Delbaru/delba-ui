'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useRef } from 'react';
import {
    visibilityClasses,
    containerClass,
    createLayoutClasses,
    classes as cx,
    splitBoxLayout,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import type { Props } from './Grid.types';
import styles from './Grid.module.scss';

const c = createLayoutClasses();

export function useGrid(input: WithRef<Props, HTMLDivElement>) {
    const {
        ref,
        children,
        frontend,
        className,
        style,
        columns,
        rows,
        gap,
        row_gap,
        column_gap,
        justify_items: _justifyItems,
        align: _alignItems,
        align_content: _alignContent,
        auto_flow: _autoFlow,
        areas,
        items,
        renderItem,
        container,
        link_state,
        ...props
    } = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const hostRef = useRef<HTMLDivElement>(null);
    const element = useElement({
        ref,
        refs: [hostRef],
        motion: frontend?.motion,
        style: { gridTemplateAreas: areas?.map((row) => `"${row}"`).join(' '), ...style },
        linkState: link_state,
        events: [{ handlers: rest }],
    });
    const change = frontend?.motion?.animate?.change;
    const collapse = resolveCollapseOptions(frontend?.collapse);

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
        collapse: collapse && { ...collapse, clip: box.min_h != null },
        layout: change && {
            host: hostRef,
            options: change,
            layoutKey: JSON.stringify([columns, rows, gap, row_gap, column_gap, areas, className]),
        },
        children,
        items,
        renderItem,
    };
}
