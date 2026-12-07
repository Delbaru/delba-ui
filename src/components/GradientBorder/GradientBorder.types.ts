import type { Options as SurfaceMotionOptions } from '#core/Motion';
import type { CSSProperties } from 'react';
import type { Responsive } from '#core';
import type { MotionTime } from '../../core/base/timing';

export interface Props {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & {
            animate?: { idle?: { effect: 'trace'; duration: MotionTime; when?: never } | false };
        };
    };
  /** CSS-gradient или var(--token), кортеж [desktop, mobile, tablet]. */
  gradient: Responsive<string>;
  /** Толщина декоративной рамки в дизайн-пикселях. По умолчанию 1. */
  width?: Responsive<number>;
  /** Continuous contour highlight pauses offscreen and respects reduced motion. */
  className?: string;
  style?: CSSProperties;
}
