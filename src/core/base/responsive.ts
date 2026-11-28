import { BREAKPOINT } from './breakpoints';

// Респонсив-значение.
// Порядок массива ВАЖЕН: [desktop, mobile, tablet]
// (мы сознательно используем этот порядок во всём layout-ядре).

// Доп. правило: `null` внутри массива означает "не трогать этот брейкпоинт"
// (то есть не генерировать класс/стиль и оставить значение от базового стиля/variant).
/** Scalars broadcast; array-valued entries belong inside an explicit band tuple. */
export type ResponsiveValue<T> = Exclude<T, readonly unknown[]> | readonly [T | null, T | null, T | null];

/** One normalization for authored props and computed values; null never inherits desktop. */
export const resolveResponsive = <T,>(value: ResponsiveValue<T>): [T | null, T | null, T | null] => {
  if (!Array.isArray(value)) return [value as T, value as T, value as T];
  if (value.length !== 3 || value[0] === undefined || value[1] === undefined || value[2] === undefined)
    throw new Error('Responsive values require [desktop, mobile, tablet]; use null to skip');
  return [value[0] as T | null, value[1] as T | null, value[2] as T | null];
};

export function resolveResponsiveWithDefaults<T>(
  value: ResponsiveValue<T> | undefined,
  defaults: ResponsiveValue<T>,
): [T | null, T | null, T | null] {
  const base = resolveResponsive<T>(defaults);
  if (value === undefined) return base;
  const resolved = resolveResponsive<T>(value);
  return [resolved[0] ?? base[0], resolved[1] ?? base[1], resolved[2] ?? base[2]];
}

/** Индекс брейкпоинта по ширине окна: 0 — desktop (≥1024), 1 — mobile (≤767), 2 — tablet. */
export const getBreakpointIndex = (viewportWidth: number): 0 | 1 | 2 => {
  if (viewportWidth <= BREAKPOINT.mobileMax) return 1;
  if (viewportWidth <= BREAKPOINT.tabletMax) return 2;
  return 0;
};

/** Значение на одном брейкпоинте (0 — desktop, 1 — mobile, 2 — tablet) с запасным вариантом. */
export const resolveResponsiveAtBreakpoint = <T,>(
  value: ResponsiveValue<T> | undefined,
  fallback: T,
  breakpointIndex: 0 | 1 | 2
): T => {
  if (value === undefined) return fallback;

  return resolveResponsive<T>(value)[breakpointIndex] ?? fallback;
};

