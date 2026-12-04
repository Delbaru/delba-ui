import type { Responsive } from '#core';

const direction: Responsive<'column'> = ['column', 'column', 'column'];
const spacing: Responsive<number> = [8, 8, 8];
const padding: Responsive<number> = [16, 16, 16];
const radius: Responsive<number> = [16, 16, 16];
const width: Responsive<number> = [336, 336, 336];
const border_width = 1;
const border_style = "solid";
const border_color = "var(--line)";
const background: Responsive<string> = [
  'var(--white-100)',
  'var(--white-100)',
  'var(--white-100)',
];
const contentHeight: Responsive<number> = [308, 308, 308];
const monthColumns: Responsive<1 | 2 | 3 | 4> = [3, 3, 3];
const monthRows: Responsive<1 | 2 | 3 | 4> = [4, 4, 4];

export const calendarConfig = {
  surface: {
    dir: direction,
    gap: spacing,
    p: padding,
    r: radius,
    w: width,
    max_w: '100%',
    border_width,
    border_style,
    border_color,
    bg: background,
  },
  contentHeight,
  monthColumns,
  monthRows,
} as const;
