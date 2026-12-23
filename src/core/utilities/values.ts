import { expandShorthand, type UtilityEntry, type UtilityScalar } from './keys';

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
export const SIZE_WORDS = keywords('auto', 'fit-content', 'max-content', 'min-content', 'stretch');
export const MAX_WORDS = keywords('none', 'fit-content', 'max-content', 'min-content', 'stretch');
export const MARGIN_WORDS = keywords('auto');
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

export const lengthOf = (property: string, words: ReadonlySet<string> = PLAIN_WORDS) => (value: UtilityEntry) => {
  if (!isScalar(value)) return null;
  const css = length(value, words);
  return css === null ? null : `${property}: ${css}`;
};

export const numberOf = (property: string, format: (value: number) => string = String) => (value: UtilityEntry) =>
  typeof value === 'number' &&
      Number.isFinite(value) ? `${property}: ${format(value)}` : null;

export const literalOf = (property: string) => (value: UtilityEntry) =>
  typeof value === 'string' &&
      isCssLiteral(value.trim()) ? `${property}: ${value.trim()}` : null;

export const spaceOf = (property: string, words: ReadonlySet<string> = PLAIN_WORDS) => (value: UtilityEntry) => {
  if (isScalar(value)) return lengthOf(property, words)(value);
  const sides = expandShorthand(value);
  if (!sides) return null;
  const css = sides.map((side) => length(side, words));
  if (!css.every((side): side is string => side !== null)) return null;
  return `${property}: ${css.every((side) => side === css[0]) ? css[0] : css.join(' ')}`;
};

export const enumOf = (property: string, map: Readonly<Record<string, string>>) => ({
  declare: (value: UtilityEntry) => (typeof value === 'string' &&
      Object.prototype.hasOwnProperty.call(map, value) ? `${property}: ${map[value]}` : null),
  domain: Object.keys(map),
});
