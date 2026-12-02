'use client';

import { usePresetProps } from '../../../core/Preset/usePresetProps';
import { visibilityClasses, createLayoutClasses, cx, splitBoxLayout, type WithRef } from '#core';
import { useElement } from '#core/Element';
import type { GridItemProps } from './GridItem.types';
import styles from './GridItem.module.scss';

const c = createLayoutClasses();

export function useGridItem(input: WithRef<GridItemProps, HTMLDivElement>) {
    const {
        ref,
        children,
        className = '',
        style,
        area,
        colSpan: _colSpan,
        rowSpan: _rowSpan,
        colStart: _colStart,
        colEnd: _colEnd,
        rowStart: _rowStart,
        rowEnd: _rowEnd,
        perspective3d,
        parallax,
        animate,
        justifyContent,
        alignItems,
        ...props
    } = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const element = useElement({
        ref,
        motion: { perspective3d, parallax, animate },
        style: { gridArea: area, ...style },
        events: [{ handlers: rest }],
    });

    return {
        root: {
            ref: element.ref,
            className: cx(
                (justifyContent !== undefined || alignItems !== undefined) && styles.GridItem,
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
