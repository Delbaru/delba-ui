'use client';

import type { AnimationEventHandler, CSSProperties, ReactNode } from 'react';

import { compose as composeEventHandlers } from '../core';
import { contentAnimationClass, type ContentAnimation, type ContentKey } from './contentMotion';
import { motionTimeCss, type MotionTime } from '../core/base/timing';
import { useSwapTransition } from './useSwapTransition';
import styles from '../core/Motion/ContentMotion.module.scss';

interface ContentMotionInput {
  animation?: ContentAnimation;
  key?: ContentKey;
  duration?: MotionTime;
  children: ReactNode;
  /** Обработчик вызывающего: зовётся вместе со своим, своп его не заменяет. */
  onAnimationEnd?: AnimationEventHandler<HTMLElement>;
}

/**
 * Один механизм появления и свопа для примитивов раскладки: класс хода на самом узле (без обёрток
 * и ремоунта), содержимое для показа, ref для замера длительности и общий `onAnimationEnd`.
 * Без анимации ключ ни на что не влияет: содержимое меняется сразу, а не после страховки.
 */
export function useContentMotion({ animation, key, duration, children, onAnimationEnd }: ContentMotionInput) {
  const swapKey = animation ? key : undefined;
  const swap = useSwapTransition(swapKey, children);
  const swapping = swapKey !== undefined;
  const motionClass = contentAnimationClass(animation, swapping && swap.exiting);

  return {
    className: motionClass ? styles[motionClass] : undefined,
    style: duration === undefined ? undefined : ({ animationDuration: motionTimeCss(duration) } satisfies CSSProperties),
    children: swap.displayChildren,
    ref: swap.ref,
    onAnimationEnd: swapping ? composeEventHandlers(swap.onAnimationEnd, onAnimationEnd) : onAnimationEnd,
  };
}
