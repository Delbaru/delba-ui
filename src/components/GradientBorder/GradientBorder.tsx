'use client';

import { boxLayout, createLayoutClasses, cx, type WithRef } from '#core';
import { GRADIENT_BORDER_WIDTH } from './GradientBorder.config';
import { useGradientBorder } from './GradientBorder.model';
import type { GradientBorderProps } from './GradientBorder.types';

const classes = createLayoutClasses();

/** Decorative contour of the positioned parent. */
export function GradientBorder({ gradient, width, ...props }: WithRef<GradientBorderProps, HTMLSpanElement>) {
  const root = useGradientBorder(props);
  return <span
      {...root}
      className={cx(root.className, ...boxLayout(classes, { bg: gradient, p: width ?? GRADIENT_BORDER_WIDTH }))}
      aria-hidden="true"
      data-reveal-skip
  />;
}
