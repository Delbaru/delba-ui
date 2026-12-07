'use client';

import { usePresetProps } from '../../../core/Preset/usePresetProps';
import { visibilityClasses, createLayoutClasses, classes as cx, splitBoxLayout, type WithRef } from '#core';
import { useElement } from '#core/Element';
import type { Props } from './GridItem.types';
import styles from './GridItem.module.scss';

const c = createLayoutClasses();

export function useGridItem(input: WithRef<Props, HTMLDivElement>) {
    const {
        ref,
        children,
        frontend,
        className = '',
        style,
        area,
        dir: _dir,
        gap: _gap,
        row_gap: _rowGap,
        column_gap: _columnGap,
        wrap: _wrap,
        display: _display,
        col_span: _colSpan,
        row_span: _rowSpan,
        col_start: _colStart,
        col_end: _colEnd,
        row_start: _rowStart,
        row_end: _rowEnd,
        justify,
        align,
        ...props
    } = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const element = useElement({
        ref,
        motion: frontend?.motion,
        style: { gridArea: area, ...style },
        events: [{ handlers: rest }],
    });

    return {
        root: {
            ref: element.ref,
            className: cx(
                (justify !== undefined || align !== undefined || _dir !== undefined || _gap !== undefined ||
                    _rowGap !== undefined || _columnGap !== undefined || _wrap !== undefined) && styles.GridItem,
                element.className,
                ...visibilityClasses(c, box.hide),
                className,
            ),
            style: element.style,
            ...element.attributes,
            ...rest,
            ...element.events,
        },
        effects: element.effects,
        children,
    };
}
