import { query as MEDIA_QUERY } from '../base/breakpoints';
import { TEXT_VARIANTS, TEXT_ROLES, TYPOGRAPHY_FIELDS, textToken } from '../base/typography';
import type { UtilityEntry } from './keys';

/** Токены варианта `--font-*`, `--tt-*`, `--ls-*`; у роли — с фолбэком на прежний вариант. */
export const fontVariant = (value: UtilityEntry) => {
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
export const lineHeight = (value: UtilityEntry) => {
  if (value === 'normal') return 'line-height: normal';
  return typeof value === 'number' &&
      Number.isFinite(value) ? `line-height: ${value}` : null;
};
