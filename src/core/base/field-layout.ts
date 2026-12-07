import type { box as BoxContract } from '../layout/box';
import type { ClassBuilder } from '../layout/layout-classes';
import { boxLayout } from '../layout/box';
import type { ResponsiveSpaceValue, SpaceValue } from '../layout/space';
import { expandShorthand } from '../utilities/keys';
import { resolveResponsive, type Responsive } from './responsive';

/**
 * Объединённый интерфейс layout-пропсов для field-компонентов
 * (Input, Textarea, Select и аналогичных).
 */
export interface FieldLayoutProps extends BoxContract.Props {
    color?: string;
    placeholder_color?: string;
}

/** Geometry with a separate native destination or field sizing variables.
 * The preset compiler owns the remaining declarations on the control surface. */
export function nativeFieldLayout(props: FieldLayoutProps): FieldLayoutProps {
    return {
        w: props.w,
        min_w: props.min_w,
        max_w: props.max_w,
        h: props.h,
        m: props.m,
        mt: props.mt,
        mr: props.mr,
        mb: props.mb,
        ml: props.ml,
        ratio: props.ratio,
    };
}

/** Классы нейтрального поля; геометрия и оформление принадлежат props/preset. */
export function fieldLayoutClasses(c: ClassBuilder, props: FieldLayoutProps): string[] {
    const surface = {
        ...props,
        grow: undefined,
        shrink: undefined,
        align_self: undefined,
        position: undefined,
        top: undefined,
        bottom: undefined,
        left: undefined,
        right: undefined,
        hide: undefined,
    };
    return [
        ...boxLayout(c, surface),
        ...c.value('color', props.color),
        ...c.value('placeholder_color', props.placeholder_color),
    ];
}

/** Положение и видимость относятся ко всему полю, включая подпись и подсказки. */
export const fieldRootLayoutClasses = (c: ClassBuilder, props: BoxContract.Props): string[] =>
    boxLayout(c, {
        grow: props.grow,
        shrink: props.shrink,
        align_self: props.align_self,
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
    pl: Responsive<SpaceValue> | undefined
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
