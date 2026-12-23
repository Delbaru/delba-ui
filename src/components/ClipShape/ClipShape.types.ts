import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { ClipShapeMove, ClipShapePoint } from './geometry';

export interface Props extends Omit<ComponentPropsWithoutRef<'div'>, 'style' | 'dangerouslySetInnerHTML'> {
    moves: readonly ClipShapeMove[];
    start?: ClipShapePoint;
    movesBelow?: readonly ClipShapeMove[];
    startBelow?: ClipShapePoint;
    defaultRadius?: number;
    scaleWithRpx?: boolean;
    /** SVG fill, including theme colors written as CSS variables. */
    background?: string;
    /** Decorative media or gradient, confined to the same contour as the fill. */
    backgroundSlot?: ReactNode;
    stroke?: string;
    strokeWidth?: number;
}
