import type { CSSProperties } from 'react';
import { resolveResponsive, type Responsive } from '../../core/base/responsive';

export const ICON_FRAME_LAYOUT = {
    display: ['inline-flex', 'inline-flex', 'inline-flex'],
    align: ['center', 'center', 'center'],
    justify: ['center', 'center', 'center'],
} as const;

interface IconStyleOptions {
    rotate?: Responsive<number | string>;
    stroke_width?: Responsive<number | string>;
    color?: string;
    fill?: string;
    stroke?: string;
}

function responsiveVariables(prefix: string, value: Responsive<number | string> | undefined, unit: string) {
    if (value === undefined) return undefined;
    const [desktop, mobile, tablet] = resolveResponsive(value);
    const format = (entry: number | string | null | undefined) =>
        entry == null ? undefined : typeof entry === 'number' ? `${entry}${unit}` : entry;

    return {
        [`--${prefix}-d`]: format(desktop),
        [`--${prefix}-m`]: format(mobile),
        [`--${prefix}-t`]: format(tablet),
    };
}

/** CSS units and responsive paint variables have one owner for all glyph renderers. */
export const iconStyles = {
    resolve({ rotate, stroke_width, color, fill, stroke }: IconStyleOptions) {
        const rotation = responsiveVariables('rotate', rotate, 'deg');
        const widths = responsiveVariables('icon-stroke-width', stroke_width, 'px');
        const strokeWidths: Record<string, string | undefined> | undefined = widths ? { '--icon-stroke-width': widths['--icon-stroke-width-d'], ...widths } : undefined;

        return {
            rotation,
            strokeWidths,
            paint: {
                ...(color && { color }),
                ...(stroke != null && { '--icon-stroke': stroke, stroke }),
                ...(fill != null && { '--icon-fill': fill, fill }),
                ...strokeWidths,
            } as CSSProperties,
        };
    },
};
