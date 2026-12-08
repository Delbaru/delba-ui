import {
    borderClasses,
    typographyClasses,
    type TypographyProps,
    type VisualProps,
    layoutSpaceClasses,
    radiusClasses,
    sizeClasses,
    type AspectRatioProps,
    type BorderStyleProps,
    type GrowProps,
    type ShrinkProps,
    type AlignSelfProps,
    type LayoutSpaceProps,
    type RadiusPropsShort,
    type SizePropsShort,
    type PositionProps,
    type VisibilityProps,
} from '../base/shared-props';
import { resolveResponsive, type Responsive } from '../base/responsive';
import type { ClassBuilder } from './layout-classes';

/** Пропсы «коробки», которые одинаково понимает корень любого компонента. */
export namespace box {
    export interface Props
        extends LayoutSpaceProps,
            SizePropsShort,
            RadiusPropsShort,
            BorderStyleProps,
            AspectRatioProps,
            GrowProps,
            ShrinkProps,
            AlignSelfProps,
            PositionProps,
            VisibilityProps,
            TypographyProps,
            VisualProps {
        /** Фон коробки на каждой полосе ширины. */
        bg?: Responsive<string>;
    }
}

export const BOX_LAYOUT_KEYS = [
    'bg',
    'font_size',
    'font_weight',
    'line_height',
    'font_family',
    'letter_spacing',
    'text_transform',
    'text_align',
    'white_space',
    'text_decoration',
    'overflow_wrap',
    'text_wrap',
    'opacity',
    'cursor',
    'overflow',
    'overflow_x',
    'overflow_y',
    'z_index',
    'box_shadow',
    'outline',
    'outline_offset',
    'p',
    'pt',
    'pr',
    'pb',
    'pl',
    'm',
    'mt',
    'mr',
    'mb',
    'ml',
    'w',
    'min_w',
    'max_w',
    'h',
    'min_h',
    'max_h',
    'r',
    'tlr',
    'trr',
    'brr',
    'blr',
    'border',
    'border_color',
    'border_style',
    'border_width',
    'border_top',
    'border_right',
    'border_bottom',
    'border_left',
    'ratio',
    'grow',
    'shrink',
    'align_self',
    'position',
    'top',
    'bottom',
    'left',
    'right',
    'hide',
] as const satisfies readonly (keyof box.Props)[];

export type BoxLayoutKey = (typeof BOX_LAYOUT_KEYS)[number];

const BOX_LAYOUT_KEY_SET: ReadonlySet<string> = new Set(BOX_LAYOUT_KEYS);

// Обычный Omit объединяет ветки union и теряет связь multiple → value/onChange у Select.
type WithoutBoxLayout<P> = P extends unknown ? Omit<P, BoxLayoutKey> : never;

/**
 * Делит пропсы на «коробку» и остальное (остальное уходит на DOM-узел). Единственное место,
 * где нужны приведения: TypeScript не сужает тип ключа по членству в Set.
 */
export function splitBoxLayout<P extends box.Props>(
    props: P,
): { box: box.Props; rest: WithoutBoxLayout<P> } {
    const box: Record<string, unknown> = {};
    const rest: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(props)) {
        if (BOX_LAYOUT_KEY_SET.has(key)) box[key] = value;
        else rest[key] = value;
    }

    return { box: box as box.Props, rest: rest as WithoutBoxLayout<P> };
}

/** Классы утилит корня из пропсов коробки. Не заданный проп ничего не добавляет. */
export function boxLayout(c: ClassBuilder, box: box.Props): string[] {
    return [
        ...layoutSpaceClasses(c, box),
        ...typographyClasses(c, box),
        ...radiusClasses(c, box),
        ...sizeClasses(c, box),
        ...c.value('bg', box.bg),
        ...borderClasses(c, box),
        ...c.value('ratio', box.ratio),
        ...c.value('grow', box.grow),
        ...c.value('shrink', box.shrink),
        ...c.value('align_self', box.align_self),
        ...c.value('position', box.position),
        ...c.value('top', box.top),
        ...c.value('bottom', box.bottom),
        ...c.value('left', box.left),
        ...c.value('right', box.right),
        ...visibilityClasses(c, box.hide),
    ];
}

/** Visibility retains its native important declaration independently of ordinary paint. */
export function visibilityClasses(c: ClassBuilder, hide: box.Props['hide']): string[] {
    if (hide === undefined) return [];
    const hidden = resolveResponsive(hide);
    return c.value('hide', [
        hidden[0] ? 'true' : null,
        hidden[1] ? 'true' : null,
        hidden[2] ? 'true' : null,
    ]);
}

/** Колонка контента страницы — одна на Flex и Grid, а не свой вариант у каждого. */
export interface ContainerProp {
    /** Поля `--s-container` по бокам, `max-width: --width-container`, по центру на всю доступную ширину. */
    container?: boolean;
}
