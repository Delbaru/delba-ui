'use client';
'use no memo';

import { type CSSProperties } from 'react';

import { classes as cx } from '#core';
import { motionTimeCss } from '../../../../../core/base/timing';
import { useHoverTransform } from '../../../../../hooks/useHoverTransform';
import type { TextAnimationContext } from '../../types';
import type { TextSlideOptions } from '../types';

import styles from './TextSlideHover.module.scss';

export function TextSlideHover({ content, options, originRef }: TextAnimationContext<TextSlideOptions>) {
  const hoverRef = useHoverTransform({ effect: 'transform', source: options?.source }, originRef ? { ref: originRef } : undefined);
  const hoverStyle = {
    '--text-slide-duration':
      options?.duration !== undefined
        ? motionTimeCss(options.duration)
        : 'var(--t-m-text-slide-hover-duration)',
    '--text-slide-hover-color': options?.hover_color ?? 'var(--primary)',
  } as CSSProperties;

  return (
    <span
        ref={hoverRef}
        className={styles.TextSlideHover}
        style={hoverStyle}
    >
      <span className={styles.Viewport}>
        <span className={cx(styles.Layer, styles.Base)}>{content}</span>

        <span
            aria-hidden="true"
            className={cx(styles.Layer, styles.Alternate)}
        >{content}</span>
      </span>
    </span>
  );
}
