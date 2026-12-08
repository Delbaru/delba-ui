import type { CSSProperties } from 'react';
import { resolveResponsive, type Responsive } from '../../core/base/responsive';
import { UTILITIES } from '../../core/utilities/registry';
import { PRESET_STYLE_PROPERTIES } from '../../core/Preset/Preset.config';
import type { flow } from '../../core/layout/flow';

/** Glyph dimensions and the surrounding surface are distinct CSS destinations. */
export const ICON_GLYPH_SIZE_KEYS = ['w', 'min_w', 'max_w', 'h', 'min_h', 'max_h'] as const;
export const ICON_SURFACE_KEYS = [
    ...UTILITIES.map(utility => utility.name),
    ...Object.keys(PRESET_STYLE_PROPERTIES),
].filter(name => !(ICON_GLYPH_SIZE_KEYS as readonly string[]).includes(name));
export const ICON_LINK_LAYOUT_KEYS = [
    'm', 'mt', 'mr', 'mb', 'ml', 'grow', 'shrink', 'align_self',
    'position', 'top', 'bottom', 'left', 'right', 'z_index',
] as const;
export const ICON_NON_LINK_LAYOUT_KEYS = [...ICON_SURFACE_KEYS, ...ICON_GLYPH_SIZE_KEYS]
    .filter(name => !(ICON_LINK_LAYOUT_KEYS as readonly string[]).includes(name));

export const ICON_FRAME_LAYOUT = {
    display: ['inline_flex', 'inline_flex', 'inline_flex'],
    align: ['center', 'center', 'center'],
    justify: ['center', 'center', 'center'],
} as const satisfies Pick<flow.Props, 'display' | 'align' | 'justify'>;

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
