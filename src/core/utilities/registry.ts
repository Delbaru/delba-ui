import { TEXT_TRANSFORM, TEXT_ALIGN, WHITE_SPACE, OVERFLOW_WRAP, TEXT_WRAP } from '../layout/typography';
import { query as MEDIA_QUERY } from '../base/breakpoints';
import {
    ALIGN_CONTENT,
    ALIGN_ITEMS,
    ALIGN_SELF,
    AUTO_FLOW,
    DIRECTION,
    DISPLAY,
    JUSTIFY_CONTENT,
    JUSTIFY_ITEMS,
    WRAP,
} from '../layout/flow';
import { FONT_NAMES, textToken } from '../base/typography';
import { fontDomain, fontVariant, lineHeight } from './typography';
export { fontDomain } from './typography';
import { entryKey, type UtilityEntry, type UtilityScalar } from './keys';
import { SIZE_WORDS, MAX_WORDS, MARGIN_WORDS, lengthOf, numberOf, literalOf, spaceOf, enumOf } from './values';

/**
 * Реестр утилит — единственный источник правды для классов раскладки: из него рантайм берёт
 * имя класса, а генератор (`tools/utilities`) — CSS под него. Порядок массива — порядок в
 * таблице стилей: шорткат раньше своих полных свойств (`p` раньше `pt`, `r` раньше `tlr`,
 * `font` раньше `font_size`), поэтому полное свойство побеждает шорткат на любом брейкпоинте.
 */

export type Breakpoint = 'd' | 'n' | 'm' | 't';

/** `n` — «ниже 1024», одним классом вместо пары одинаковых mobile + tablet. */
export const MEDIA: Readonly<Record<Breakpoint, string>> = {
    d: MEDIA_QUERY.desktop,
    n: MEDIA_QUERY.below,
    m: MEDIA_QUERY.mobile,
    t: MEDIA_QUERY.tablet,
};

/** Внутри одной утилиты `n` идёт раньше `m` и `t`: у элемента они вместе не встречаются. */
export const BREAKPOINTS: readonly Breakpoint[] = ['d', 'n', 'm', 't'];

export interface Utility {
  /** Префикс класса — он же имя пропа на вызове, где это возможно. */
  readonly name: string;
  /** CSS-объявления под значение; `null` — значение этой утилите не подходит. */
  readonly declare: (value: UtilityEntry) => string | null;
  /** Закрытый словарь: генератор печатает его целиком, искать значения в коде не нужно. */
  readonly domain?: readonly UtilityScalar[];
  /** Принимает шорткат `[верх, право, низ, лево]` (у `p` и `m`). */
  readonly shorthand?: boolean;
}

const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const utilities = [
    { name: 'display', ...enumOf('display', DISPLAY) },
    { name: 'w', declare: lengthOf('width', SIZE_WORDS) },
    { name: 'min_w', declare: lengthOf('min-width', SIZE_WORDS) },
    { name: 'max_w', declare: lengthOf('max-width', MAX_WORDS) },
    { name: 'h', declare: lengthOf('height', SIZE_WORDS) },
    { name: 'min_h', declare: lengthOf('min-height', SIZE_WORDS) },
    { name: 'max_h', declare: lengthOf('max-height', MAX_WORDS) },

    { name: 'p', declare: spaceOf('padding'), shorthand: true },
    { name: 'pt', declare: spaceOf('padding-top') },
    { name: 'pr', declare: spaceOf('padding-right') },
    { name: 'pb', declare: spaceOf('padding-bottom') },
    { name: 'pl', declare: spaceOf('padding-left') },
    { name: 'm', declare: spaceOf('margin', MARGIN_WORDS), shorthand: true },
    { name: 'mt', declare: spaceOf('margin-top', MARGIN_WORDS) },
    { name: 'mr', declare: spaceOf('margin-right', MARGIN_WORDS) },
    { name: 'mb', declare: spaceOf('margin-bottom', MARGIN_WORDS) },
    { name: 'ml', declare: spaceOf('margin-left', MARGIN_WORDS) },

    { name: 'r', declare: lengthOf('border-radius') },
    { name: 'tlr', declare: lengthOf('border-top-left-radius') },
    { name: 'trr', declare: lengthOf('border-top-right-radius') },
    { name: 'brr', declare: lengthOf('border-bottom-right-radius') },
    { name: 'blr', declare: lengthOf('border-bottom-left-radius') },

    { name: 'bg', declare: literalOf('background') },
    {
        name: 'position',
        ...enumOf('position', { static: 'static', relative: 'relative', absolute: 'absolute', fixed: 'fixed', sticky: 'sticky', inherit: 'inherit', initial: 'initial', unset: 'unset', revert: 'revert', 'revert-layer': 'revert-layer', '-webkit-sticky': '-webkit-sticky' })
    },
    { name: 'top', declare: lengthOf('top', MARGIN_WORDS) },
    { name: 'bottom', declare: lengthOf('bottom', MARGIN_WORDS) },
    { name: 'left', declare: lengthOf('left', MARGIN_WORDS) },
    { name: 'right', declare: lengthOf('right', MARGIN_WORDS) },
    { name: 'hide', declare: (value) => value === 'true' ? 'display: none !important' : null, domain: ['true'] },
    { name: 'color', declare: literalOf('color') },
    { name: 'placeholder_color', declare: literalOf('--field-placeholder-color') },

    { name: 'gap', declare: lengthOf('gap') },
    { name: 'row_gap', declare: lengthOf('row-gap') },
    { name: 'column_gap', declare: lengthOf('column-gap') },

    { name: 'border_width', declare: lengthOf('border-width') },
    { name: 'outline_offset', declare: lengthOf('outline-offset') },
    {
        name: 'border_style',
        ...enumOf('border-style', { solid: 'solid', dashed: 'dashed', dotted: 'dotted', double: 'double', none: 'none' })
    },
    { name: 'border_color', declare: literalOf('border-color') },
    { name: 'border', declare: literalOf('border') },
    { name: 'border_top', declare: literalOf('border-top') },
    { name: 'border_right', declare: literalOf('border-right') },
    { name: 'border_bottom', declare: literalOf('border-bottom') },
    { name: 'border_left', declare: literalOf('border-left') },

    { name: 'dir', ...enumOf('flex-direction', DIRECTION) },
    { name: 'wrap', ...enumOf('flex-wrap', WRAP) },
    { name: 'align', ...enumOf('align-items', ALIGN_ITEMS) },
    { name: 'align_self', ...enumOf('align-self', ALIGN_SELF) },
    { name: 'justify', ...enumOf('justify-content', JUSTIFY_CONTENT) },
    { name: 'justify_items', ...enumOf('justify-items', JUSTIFY_ITEMS) },
    { name: 'align_content', ...enumOf('align-content', ALIGN_CONTENT) },
    { name: 'auto_flow', ...enumOf('grid-auto-flow', AUTO_FLOW) },

    { name: 'columns', declare: numberOf('grid-template-columns', (n) => `repeat(${n}, minmax(0, 1fr))`) },
    { name: 'rows', declare: numberOf('grid-template-rows', (n) => `repeat(${n}, minmax(0, 1fr))`) },
    { name: 'col_span', declare: numberOf('grid-column-end', (n) => `span ${n}`) },
    { name: 'row_span', declare: numberOf('grid-row-end', (n) => `span ${n}`) },
    { name: 'col_start', declare: numberOf('grid-column-start') },
    { name: 'col_end', declare: numberOf('grid-column-end') },
    { name: 'row_start', declare: numberOf('grid-row-start') },
    { name: 'row_end', declare: numberOf('grid-row-end') },

    { name: 'font', declare: fontVariant, domain: fontDomain() },
    { name: 'font_size', declare: lengthOf('font-size') },
    { name: 'font_weight', declare: numberOf('font-weight'), domain: range(100, 900, 100) },
    { name: 'line_height', declare: lineHeight },
    {
        name: 'font_family',
        ...enumOf('font-family', { ...Object.fromEntries(FONT_NAMES.map(name => [name, `var(--font-family-${textToken(name)})`])), inherit: 'inherit' })
    },
    { name: 'text_transform', ...enumOf('text-transform', TEXT_TRANSFORM) },
    { name: 'letter_spacing', declare: lengthOf('letter-spacing', new Set(['normal'])) },
    { name: 'text_align', ...enumOf('text-align', TEXT_ALIGN) },
    { name: 'white_space', ...enumOf('white-space', WHITE_SPACE) },
    { name: 'overflow_wrap', ...enumOf('overflow-wrap', OVERFLOW_WRAP) },
    { name: 'text_wrap', ...enumOf('text-wrap', TEXT_WRAP) },

    {
        name: 'object_fit',
        ...enumOf('object-fit', { contain: 'contain', cover: 'cover', fill: 'fill', none: 'none', scale_down: 'scale-down' })
    },
    {
        name: 'object_position',
        ...enumOf('object-position', {
          center: 'center', top: 'top', bottom: 'bottom', left: 'left', right: 'right',
          top_left: 'top left', top_center: 'top center', top_right: 'top right', center_left: 'center left',
          center_right: 'center right', bottom_left: 'bottom left', bottom_center: 'bottom center', bottom_right: 'bottom right',
        }),
    },

    { name: 'grow', declare: numberOf('flex-grow'), domain: range(0, 12) },
    { name: 'shrink', declare: numberOf('flex-shrink'), domain: range(0, 12) },
    {
        name: 'ratio',
        declare: (value) => {
          if (typeof value === 'number') return Number.isFinite(value) &&
              value > 0 ? `aspect-ratio: ${value}` : null;
          if (typeof value !== 'string') return null;
          const ratio = value.trim();
          return ratio === 'auto' ||
              /^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(ratio) ? `aspect-ratio: ${ratio}` : null;
        },
    },
] as const satisfies readonly Utility[];

export const UTILITIES: readonly Utility[] = utilities;

const UTILITY_BY_NAME: ReadonlyMap<string, Utility> = new Map(UTILITIES.map((utility) => [utility.name, utility]));

export type UtilityProperty = (typeof utilities)[number]['name'];

/** A visual prop has one registered name; legacy aliases are not admitted. */
export const resolveUtility = (name: string): Utility | undefined => UTILITY_BY_NAME.get(name);

/** Класс утилиты без брейкпоинта; `null` — значение не подходит. */
export function utilityClassName(utility: Utility, value: UtilityEntry): string | null {
  if (utility.declare(value) === null) return null;
  if (
      !utility.shorthand &&
      Array.isArray(value)
  ) return null;
  return `${utility.name}_${entryKey(value)}`;
}
