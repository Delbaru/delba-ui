import type { CSSProperties } from 'react';
import type { FontName } from '../../theme';
import type { ClassBuilder } from '../layout/layout-classes';
import type { SizeValue } from '../layout/size';
import type { ResponsiveSpaceValue, SpaceValue } from '../layout/space';
import type { Responsive } from './responsive';
import type { ALIGN_SELF } from '../layout/flow';
import type { TEXT_ALIGN, TEXT_TRANSFORM, WHITE_SPACE, OVERFLOW_WRAP, TEXT_WRAP } from '../layout/typography';

// ── Prop interfaces ─────────────────────────────────────

/** Space props for layout components (SpaceValue = number | string for directional). */
export interface LayoutSpaceProps {
    p?: ResponsiveSpaceValue;
    pt?: Responsive<SpaceValue>;
    pr?: Responsive<SpaceValue>;
    pb?: Responsive<SpaceValue>;
    pl?: Responsive<SpaceValue>;
    m?: ResponsiveSpaceValue;
    mt?: Responsive<SpaceValue>;
    mr?: Responsive<SpaceValue>;
    mb?: Responsive<SpaceValue>;
    ml?: Responsive<SpaceValue>;
}

/** Canonical size props. */
export interface SizePropsShort {
    w?: Responsive<SizeValue>;
    min_w?: Responsive<SizeValue>;
    max_w?: Responsive<SizeValue>;
    h?: Responsive<SizeValue>;
    min_h?: Responsive<SizeValue>;
    max_h?: Responsive<SizeValue>;
}

export type SizeInput = SizePropsShort;

/** Canonical radius props. */
export interface RadiusPropsShort {
    r?: Responsive<number | string>;
    tlr?: Responsive<number | string>;
    trr?: Responsive<number | string>;
    brr?: Responsive<number | string>;
    blr?: Responsive<number | string>;
}

export type RadiusInput = RadiusPropsShort;

/** Border props: each value becomes a utility class. */
export interface BorderStyleProps {
    border?: Responsive<string>;
    border_color?: Responsive<string>;
    border_style?: Responsive<string>;
    border_width?: Responsive<string | number>;
    border_top?: Responsive<string>;
    border_right?: Responsive<string>;
    border_bottom?: Responsive<string>;
    border_left?: Responsive<string>;
}

export type AspectRatioValue = Exclude<CSSProperties['aspectRatio'], undefined>;

export interface AspectRatioProps {
    ratio?: Responsive<AspectRatioValue>;
}

export interface GrowProps {
    grow?: Responsive<number>;
}

export interface ShrinkProps {
    shrink?: Responsive<number>;
}

/** Position of this item within its flex/grid parent. */
export type AlignSelfValue = keyof typeof ALIGN_SELF;

export interface AlignSelfProps {
    align_self?: Responsive<AlignSelfValue>;
}

/** Положение коробки: числа смещения измеряются в дизайн-пикселях, строки — в CSS-единицах. */
export interface PositionProps {
    /** Способ позиционирования на каждой полосе ширины. */
    position?: Responsive<NonNullable<CSSProperties['position']>>;
    /** Смещение от верхнего края. */
    top?: Responsive<SpaceValue>;
    /** Смещение от нижнего края. */
    bottom?: Responsive<SpaceValue>;
    /** Смещение от левого края. */
    left?: Responsive<SpaceValue>;
    /** Смещение от правого края. */
    right?: Responsive<SpaceValue>;
}

export interface VisibilityProps {
    /** true скрывает коробку через display:none; false/null сохраняют её обычное отображение. */
    hide?: Responsive<boolean>;
}

// ── Class helpers ───────────────────────────────────────

export const layoutSpaceClasses = (c: ClassBuilder, s: LayoutSpaceProps): string[] => [
    ...c.value('p', s.p),
    ...c.value('pt', s.pt),
    ...c.value('pr', s.pr),
    ...c.value('pb', s.pb),
    ...c.value('pl', s.pl),
    ...c.value('m', s.m),
    ...c.value('mt', s.mt),
    ...c.value('mr', s.mr),
    ...c.value('mb', s.mb),
    ...c.value('ml', s.ml),
];

export const sizeClasses = (c: ClassBuilder, s: SizeInput): string[] => [
    ...c.value('w', s.w),
    ...c.value('min_w', s.min_w),
    ...c.value('max_w', s.max_w),
    ...c.value('h', s.h),
    ...c.value('min_h', s.min_h),
    ...c.value('max_h', s.max_h),
];

export const radiusClasses = (c: ClassBuilder, r: RadiusInput): string[] => {
    const radius = r;
    return [
        ...c.value('r', radius.r),
        ...c.value('tlr', radius.tlr),
        ...c.value('trr', radius.trr),
        ...c.value('brr', radius.brr),
        ...c.value('blr', radius.blr),
    ];
};

export const borderClasses = (c: ClassBuilder, b: BorderStyleProps): string[] => [
    ...c.value('border_width', b.border_width),
    ...c.value('border_style', b.border_style),
    ...c.value('border_color', b.border_color),
    ...c.value('border', b.border),
    ...c.value('border_top', b.border_top),
    ...c.value('border_right', b.border_right),
    ...c.value('border_bottom', b.border_bottom),
    ...c.value('border_left', b.border_left),
];

/** Shared typography for every native visual host. */
export interface TypographyProps {
    font_size?: Responsive<number | string>;
    font_weight?: Responsive<number>;
    line_height?: Responsive<'normal' | number>;
    font_family?: Responsive<FontName | 'inherit'>;
    letter_spacing?: Responsive<number | string>;
    text_transform?: Responsive<keyof typeof TEXT_TRANSFORM>;
    text_align?: Responsive<keyof typeof TEXT_ALIGN>;
    white_space?: Responsive<keyof typeof WHITE_SPACE>;
    text_decoration?: Responsive<string>;
    overflow_wrap?: Responsive<keyof typeof OVERFLOW_WRAP>;
    text_wrap?: Responsive<keyof typeof TEXT_WRAP>;
}

/** Native presentation handled by the preset runtime without generated utilities. */
export interface VisualProps {
    opacity?: Responsive<number>;
    cursor?: Responsive<NonNullable<CSSProperties['cursor']>>;
    overflow?: Responsive<NonNullable<CSSProperties['overflow']>>;
    overflow_x?: Responsive<NonNullable<CSSProperties['overflowX']>>;
    overflow_y?: Responsive<NonNullable<CSSProperties['overflowY']>>;
    z_index?: Responsive<number | 'auto' | `var(--${string})`>;
    box_shadow?: Responsive<string>;
    /** Native CSS outline; the project owns its visible focus appearance. */
    outline?: Responsive<string>;
    /** Numbers are RPX lengths, including negative inset focus rings. */
    outline_offset?: Responsive<SpaceValue>;
}

export const typographyClasses = (c: ClassBuilder, props: TypographyProps): string[] => [
    ...c.value('font_size', props.font_size),
    ...c.value('font_weight', props.font_weight),
    ...c.value('line_height', props.line_height),
    ...c.value('font_family', props.font_family),
    ...c.value('letter_spacing', props.letter_spacing),
    ...c.value('text_transform', props.text_transform),
    ...c.value('text_align', props.text_align),
    ...c.value('white_space', props.white_space),
];
