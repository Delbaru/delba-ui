'use client';

import type { CSSProperties } from 'react';
import { classes as cx, type WithRef } from '#core';
import { useElement } from '#core/Element';
import { motionTimeCss } from '../../core/base/timing';
import { useAnimationVisibility } from '../../hooks/useAnimationVisibility';
import type { Props } from './GradientBorder.types';
import styles from './GradientBorder.module.scss';

export function useGradientBorder({
        frontend,
        ref,
        className,
        style
    }: WithRef<Omit<Props, 'gradient' | 'width'>, HTMLSpanElement>) {
    const { animate } = frontend?.motion ?? {};
  const trace = animate?.idle;
  const visibilityRef = useAnimationVisibility(Boolean(trace));
  const traceStyle: (CSSProperties & { '--gradient-border-duration': string }) | undefined = trace
    ? { '--gradient-border-duration': motionTimeCss(trace.duration) }
    : undefined;
  const element = useElement({ ref, refs: [visibilityRef], style: { ...traceStyle, ...style } });

  return {
    ref: element.ref,
    className: cx(styles.GradientBorder, trace && styles.Trace, className),
    style: element.style,
  };
}
