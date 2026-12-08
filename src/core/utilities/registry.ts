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
import { FONT_NAMES, TEXT_VARIANTS, TEXT_ROLES, TYPOGRAPHY_FIELDS, textToken } from '../base/typography';
import { entryKey, expandShorthand, type UtilityEntry, type UtilityScalar } from './keys';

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

const rpx = (value: number) => `calc(var(--rpx) * ${value})`;

const IMPORTANT = /\s*!important$/;
const LENGTH_UNIT = /^-?(\d+\.?\d*|\.\d+)(px|%|r?em|ch|ex|vw|vh|dvw|dvh|svw|svh|lvw|lvh|vmin|vmax|fr)$/;
const CSS_FUNCTION = /^(calc|min|max|clamp|var|env|fit-content)\(.*\)$/;

/**
 * Ключевые слова, которые свойство ПРИНИМАЕТ. Недопустимое (`max-height: auto`, `padding: auto`)
 * браузер выбрасывает, а в кортеже это опасно: переопределение брейкпоинта молча не срабатывает, и
 * база desktop протекает на телефон. Поэтому такое значение класса не получает вовсе.
 */
const keywords = (...words: string[]): ReadonlySet<string> => new Set(['inherit', 'initial', 'unset', ...words]);
const SIZE_WORDS = keywords('auto', 'fit-content', 'max-content', 'min-content', 'stretch');
const MAX_WORDS = keywords('none', 'fit-content', 'max-content', 'min-content', 'stretch');
const MARGIN_WORDS = keywords('auto');
const PLAIN_WORDS = keywords();

/** Похоже на длину CSS: `12rem`, `100%`, `calc(…)`, `var(--x)` и слово, которое свойство принимает. */
const isLength = (value: string, words: ReadonlySet<string>): boolean => {
  const bare = value.replace(IMPORTANT, '');
  return bare === '0' || LENGTH_UNIT.test(bare) || words.has(bare) || CSS_FUNCTION.test(bare);
};

/** Похоже на значение CSS (цвет, рамка, фон): только его алфавит — не путь, не почта, не текст. */
const isCssLiteral = (value: string): boolean => /^[#A-Za-z0-9.-][A-Za-z0-9#().,%\s/*+!'"-]*$/.test(value);

/** Длина: число — дизайн-пиксели, строка — только то, что похоже на длину CSS. */
const length = (value: UtilityScalar, words: ReadonlySet<string> = PLAIN_WORDS): string | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? rpx(value) : null;
  const trimmed = value.trim();
  if (trimmed === '0') return rpx(0);
  return isLength(trimmed, words) ? trimmed : null;
};

const isScalar = (value: UtilityEntry): value is UtilityScalar => !Array.isArray(value);

const lengthOf = (property: string, words: ReadonlySet<string> = PLAIN_WORDS) => (value: UtilityEntry) => {
  if (!isScalar(value)) return null;
  const css = length(value, words);
  return css === null ? null : `${property}: ${css}`;
};

const numberOf = (property: string, format: (value: number) => string = String) => (value: UtilityEntry) =>
  typeof value === 'number' &&
      Number.isFinite(value) ? `${property}: ${format(value)}` : null;

const literalOf = (property: string) => (value: UtilityEntry) =>
  typeof value === 'string' &&
      isCssLiteral(value.trim()) ? `${property}: ${value.trim()}` : null;

const spaceOf = (property: string, words: ReadonlySet<string> = PLAIN_WORDS) => (value: UtilityEntry) => {
  if (isScalar(value)) return lengthOf(property, words)(value);
  const sides = expandShorthand(value);
  if (!sides) return null;
  const css = sides.map((side) => length(side, words));
  if (!css.every((side): side is string => side !== null)) return null;
  return `${property}: ${css.every((side) => side === css[0]) ? css[0] : css.join(' ')}`;
};

const enumOf = (property: string, map: Readonly<Record<string, string>>) => ({
  declare: (value: UtilityEntry) => (typeof value === 'string' &&
      Object.prototype.hasOwnProperty.call(map, value) ? `${property}: ${map[value]}` : null),
  domain: Object.keys(map),
});

/** Имя варианта: вариант проекта или служебная роль кита (`core/base/typography.ts`). */

/** Токены варианта `--font-*`, `--tt-*`, `--ls-*`; у роли — с фолбэком на прежний вариант. */
const fontVariant = (value: UtilityEntry) => {
  if (value === 'inherit') return 'font: inherit; text-transform: inherit; letter-spacing: inherit';
  if (typeof value !== 'string') return null;
  const token = textToken(value);
  const configured = TYPOGRAPHY_FIELDS as Readonly<Record<string, Readonly<Record<'desktop' | 'mobile' | 'tablet', readonly string[]>>>>;
  if (!Object.hasOwn(configured, value)) return null;
  const fields = configured[value];
  if (!fields) return null;
  return (['desktop', 'mobile', 'tablet'] as const).map(band => {
    const declarations = fields[band].map(property => `${property}: var(--type-${token}-${property})`).join('; ');
    return declarations ? `@media ${MEDIA_QUERY[band]} { ${declarations}; }` : '';
  }).filter(Boolean).join(' ');
};

/** Словарь `font`: варианты проекта (не заданы — прежний набор), роли кита и `inherit`. */
export const fontDomain = (variants: readonly string[] = TEXT_VARIANTS): string[] => [...variants, ...Object.keys(TEXT_ROLES), 'inherit'];

/** Высота строки: число — доля (`1.2` → класс `lineHeight_1.2`) или `normal`. */
const lineHeight = (value: UtilityEntry) => {
  if (value === 'normal') return 'line-height: normal';
  return typeof value === 'number' &&
      Number.isFinite(value) ? `line-height: ${value}` : null;
};

const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const utilities = [
  {
      name: 'display',
      ...enumOf('display', DISPLAY)
  },
  {
      name: 'w',
      declare: lengthOf('width', SIZE_WORDS)
  },
  {
      name: 'min_w',
      declare: lengthOf('min-width', SIZE_WORDS)
  },
  {
      name: 'max_w',
      declare: lengthOf('max-width', MAX_WORDS)
  },
  {
      name: 'h',
      declare: lengthOf('height', SIZE_WORDS)
  },
  {
      name: 'min_h',
      declare: lengthOf('min-height', SIZE_WORDS)
  },
  {
      name: 'max_h',
      declare: lengthOf('max-height', MAX_WORDS)
  },

  {
      name: 'p',
      declare: spaceOf('padding'),
      shorthand: true
  },
  {
      name: 'pt',
      declare: spaceOf('padding-top')
  },
  {
      name: 'pr',
      declare: spaceOf('padding-right')
  },
  {
      name: 'pb',
      declare: spaceOf('padding-bottom')
  },
  {
      name: 'pl',
      declare: spaceOf('padding-left')
  },
  {
      name: 'm',
      declare: spaceOf('margin', MARGIN_WORDS),
      shorthand: true
  },
  {
      name: 'mt',
      declare: spaceOf('margin-top', MARGIN_WORDS)
  },
  {
      name: 'mr',
      declare: spaceOf('margin-right', MARGIN_WORDS)
  },
  {
      name: 'mb',
      declare: spaceOf('margin-bottom', MARGIN_WORDS)
  },
  {
      name: 'ml',
      declare: spaceOf('margin-left', MARGIN_WORDS)
  },

  {
      name: 'r',
      declare: lengthOf('border-radius')
  },
  {
      name: 'tlr',
      declare: lengthOf('border-top-left-radius')
  },
  {
      name: 'trr',
      declare: lengthOf('border-top-right-radius')
  },
  {
      name: 'brr',
      declare: lengthOf('border-bottom-right-radius')
  },
  {
      name: 'blr',
      declare: lengthOf('border-bottom-left-radius')
  },

  {
      name: 'bg',
      declare: literalOf('background')
  },
  {
      name: 'position',
      ...enumOf('position', { static: 'static', relative: 'relative', absolute: 'absolute', fixed: 'fixed', sticky: 'sticky', inherit: 'inherit', initial: 'initial', unset: 'unset', revert: 'revert', 'revert-layer': 'revert-layer', '-webkit-sticky': '-webkit-sticky' })
  },
  {
      name: 'top',
      declare: lengthOf('top', MARGIN_WORDS)
  },
  {
      name: 'bottom',
      declare: lengthOf('bottom', MARGIN_WORDS)
  },
  {
      name: 'left',
      declare: lengthOf('left', MARGIN_WORDS)
  },
  {
      name: 'right',
      declare: lengthOf('right', MARGIN_WORDS)
  },
  {
      name: 'hide',
      declare: (value) => value === 'true' ? 'display: none !important' : null,
      domain: ['true']
  },
  {
      name: 'color',
      declare: literalOf('color')
  },
  {
      name: 'placeholder_color',
      declare: literalOf('--field-placeholder-color')
  },

  {
      name: 'gap',
      declare: lengthOf('gap')
  },
  {
      name: 'row_gap',
      declare: lengthOf('row-gap')
  },
  {
      name: 'column_gap',
      declare: lengthOf('column-gap')
  },

  {
      name: 'border_width',
      declare: lengthOf('border-width')
  },
  {
      name: 'outline_offset',
      declare: lengthOf('outline-offset')
  },
  {
      name: 'border_style',
      ...enumOf('border-style', { solid: 'solid', dashed: 'dashed', dotted: 'dotted', double: 'double', none: 'none' })
  },
  {
      name: 'border_color',
      declare: literalOf('border-color')
  },
  {
      name: 'border',
      declare: literalOf('border')
  },
  {
      name: 'border_top',
      declare: literalOf('border-top')
  },
  {
      name: 'border_right',
      declare: literalOf('border-right')
  },
  {
      name: 'border_bottom',
      declare: literalOf('border-bottom')
  },
  {
      name: 'border_left',
      declare: literalOf('border-left')
  },

  {
      name: 'dir',
      ...enumOf('flex-direction', DIRECTION)
  },
  {
      name: 'wrap',
      ...enumOf('flex-wrap', WRAP)
  },
  {
      name: 'align',
      ...enumOf('align-items', ALIGN_ITEMS)
  },
  {
      name: 'align_self',
      ...enumOf('align-self', ALIGN_SELF)
  },
  {
      name: 'justify',
      ...enumOf('justify-content', JUSTIFY_CONTENT)
  },
  {
      name: 'justify_items',
      ...enumOf('justify-items', JUSTIFY_ITEMS)
  },
  {
      name: 'align_content',
      ...enumOf('align-content', ALIGN_CONTENT)
  },
  {
      name: 'auto_flow',
      ...enumOf('grid-auto-flow', AUTO_FLOW)
  },

  {
      name: 'columns',
      declare: numberOf('grid-template-columns', (n) => `repeat(${n}, minmax(0, 1fr))`)
  },
  {
      name: 'rows',
      declare: numberOf('grid-template-rows', (n) => `repeat(${n}, minmax(0, 1fr))`)
  },
  {
      name: 'col_span',
      declare: numberOf('grid-column-end', (n) => `span ${n}`)
  },
  {
      name: 'row_span',
      declare: numberOf('grid-row-end', (n) => `span ${n}`)
  },
  {
      name: 'col_start',
      declare: numberOf('grid-column-start')
  },
  {
      name: 'col_end',
      declare: numberOf('grid-column-end')
  },
  {
      name: 'row_start',
      declare: numberOf('grid-row-start')
  },
  {
      name: 'row_end',
      declare: numberOf('grid-row-end')
  },

  {
      name: 'font',
      declare: fontVariant,
      domain: fontDomain()
  },
  {
      name: 'font_size',
      declare: lengthOf('font-size')
  },
  {
      name: 'font_weight',
      declare: numberOf('font-weight'),
      domain: range(100, 900, 100)
  },
  {
      name: 'line_height',
      declare: lineHeight
  },
  {
      name: 'font_family',
      ...enumOf('font-family', { ...Object.fromEntries(FONT_NAMES.map(name => [name, `var(--font-family-${textToken(name)})`])), inherit: 'inherit' })
  },
  {
      name: 'text_transform',
      ...enumOf('text-transform', TEXT_TRANSFORM)
  },
  {
      name: 'letter_spacing',
      declare: lengthOf('letter-spacing', new Set(['normal']))
  },
  {
      name: 'text_align',
      ...enumOf('text-align', TEXT_ALIGN)
  },
  {
      name: 'white_space',
      ...enumOf('white-space', WHITE_SPACE)
  },
  {
      name: 'overflow_wrap',
      ...enumOf('overflow-wrap', OVERFLOW_WRAP)
  },
  {
      name: 'text_wrap',
      ...enumOf('text-wrap', TEXT_WRAP)
  },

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

  {
      name: 'grow',
      declare: numberOf('flex-grow'),
      domain: range(0, 12)
  },
  {
      name: 'shrink',
      declare: numberOf('flex-shrink'),
      domain: range(0, 12)
  },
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
