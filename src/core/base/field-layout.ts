import type { ClassBuilder } from '../layout/layout-classes';
import { boxLayout, type BoxLayoutProps } from '../layout/box';
import type { ResponsiveSpaceValue, SpaceValue } from '../layout/space';
import { expandShorthand } from '../utilities/keys';
import { resolveResponsive, type ResponsiveValue } from './responsive';

/**
 * Объединённый интерфейс layout-пропсов для field-компонентов
 * (Input, Textarea, Select и аналогичных).
 */
export interface FieldLayoutProps extends BoxLayoutProps {
    variant?: ResponsiveValue<string>;
    size?: ResponsiveValue<string>;
    color?: string;
    placeholderColor?: string;
}

/** Общие умолчания полей: явная геометрия отменяет размер-пресет, явный size сохраняется. */
export function resolveFieldLayout(props: FieldLayoutProps): FieldLayoutProps {
    const hasExplicitSize = props.w !== undefined ||
        props.minW !== undefined ||
        props.maxW !== undefined ||
        props.h !== undefined ||
        props.minH !== undefined ||
        props.maxH !== undefined;
    return {
        ...props,
        variant: props.variant ?? 'primary',
        size: props.size ?? (hasExplicitSize ? undefined : 'default'),
    };
}

/** Geometry with a separate native destination or field sizing variables.
 * The preset compiler owns the remaining declarations on the control surface. */
export function nativeFieldLayout(props: FieldLayoutProps): FieldLayoutProps {
    return {
        variant: props.variant,
        size: props.size,
        w: props.w,
        minW: props.minW,
        maxW: props.maxW,
        h: props.h,
        m: props.m,
        mt: props.mt,
        mr: props.mr,
        mb: props.mb,
        ml: props.ml,
        aspectRatio: props.aspectRatio,
    };
}

/** Классы поля за один вызов: вариант и размер — из модуля поля, остальное — утилиты. */
export function fieldLayoutClasses(c: ClassBuilder, props: FieldLayoutProps): string[] {
    const surface = {
        ...props,
        grow: undefined,
        shrink: undefined,
        alignSelf: undefined,
        position: undefined,
        top: undefined,
        bottom: undefined,
        left: undefined,
        right: undefined,
        hide: undefined,
    };
    return [
        ...c.value('variant', props.variant),
        ...c.value('size', props.size),
        ...boxLayout(c, surface),
        ...c.value('color', props.color),
        ...c.value('placeholderColor', props.placeholderColor),
    ];
}

/** Положение и видимость относятся ко всему полю, включая подпись и подсказки. */
export const fieldRootLayoutClasses = (c: ClassBuilder, props: BoxLayoutProps): string[] =>
    boxLayout(c, {
        grow: props.grow,
        shrink: props.shrink,
        alignSelf: props.alignSelf,
        position: props.position,
        top: props.top,
        bottom: props.bottom,
        left: props.left,
        right: props.right,
        hide: props.hide,
    });

const isSpaceToken = (value: unknown): value is number | string =>
    typeof value === 'number' || typeof value === 'string';

const extractLeftFromEntry = (entry: unknown): number | string | null | undefined => {
    if (
        entry === null ||
        entry === undefined
    ) return entry;
    if (isSpaceToken(entry)) return entry;
    if (
        Array.isArray(entry) &&
        entry.every(isSpaceToken)
    ) {
        return expandShorthand(entry)?.[3];
    }
    return undefined;
};

/**
 * Возвращает `padding-left` для helper-текста (error/comment)
 * на основе `p`/`pl` пропсов field-компонента.
 *
 * Поддерживает:
 * - число / строку
 * - responsive-массив `[desktop, mobile, tablet]`, где каждый breakpoint
 *   может быть числом, строкой или вложенным shorthand-массивом из 1–4 сторон.
 */
export function fieldHelperPaddingLeft(
    p: ResponsiveSpaceValue | undefined,
    pl: ResponsiveValue<SpaceValue> | undefined
): [SpaceValue | null, SpaceValue | null, SpaceValue | null] | undefined {
    if (pl !== undefined) return resolveResponsive(pl);
    if (p === undefined) return undefined;
    const [d0, m0, t0] = resolveResponsive(p);
    const d = extractLeftFromEntry(d0) ?? null;
    const m = extractLeftFromEntry(m0) ?? null;
    const t = extractLeftFromEntry(t0) ?? null;

    if (
        d === null &&
        m === null &&
        t === null
    ) return undefined;
    return [d, m, t];
}
