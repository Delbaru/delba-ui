import { clamp } from '../core/utils';
import { motionDefaults } from '../core/base/motion-config';

const PARALLAX_STYLE_PROPS = [
  '--parallax-translate-x',
  '--parallax-translate-y',
  '--parallax-transform',
] as const;

export type MotionTarget = HTMLElement | SVGElement;

export type MotionValues = {
  translateX: number;
  translateY: number;
};

export type ParallaxDirection = 'up' | 'down' | 'left' | 'right';

export type ParallaxConfig = {
  direction?: ParallaxDirection;
  distance?: number;
  ease?: number;
  /** spring — прежнее догоняющее движение; scroll — привязка к view timeline браузера, с fallback. */
  mode?: 'spring' | 'scroll';
};

export type ParallaxInput = number | ParallaxConfig;

type NormalizedParallaxConfig = {
  direction: ParallaxDirection;
  distance: number;
  ease: number;
  mode: 'spring' | 'scroll';
};

const DEFAULT_CONFIG: NormalizedParallaxConfig = {
  direction: 'up',
  distance: motionDefaults.parallax.distance,
  ease: motionDefaults.parallax.ease,
  mode: 'spring',
};

export const INITIAL_VALUES: MotionValues = {
  translateX: 0,
  translateY: 0,
};

export function normalizeParallaxConfig(
  input: ParallaxInput | undefined,
): NormalizedParallaxConfig | null {
  if (input === undefined || input === null) {
    return null;
  }

  if (typeof input === 'number') {
    return {
      ...DEFAULT_CONFIG,
      distance: Math.abs(input),
    };
  }

  return {
    direction: input.direction ?? DEFAULT_CONFIG.direction,
    distance: Math.abs(input.distance ?? DEFAULT_CONFIG.distance),
    ease: input.ease ?? DEFAULT_CONFIG.ease,
    mode: input.mode ?? DEFAULT_CONFIG.mode,
  };
}

export function clearMotionStyles(node: MotionTarget | null) {
  if (!node) return;

  for (const prop of PARALLAX_STYLE_PROPS) {
    node.style.removeProperty(prop);
  }
}

export function applyMotionValues(node: MotionTarget, values: MotionValues) {
  const x = `${values.translateX.toFixed(3)}px`;
  const y = `${values.translateY.toFixed(3)}px`;
  if (node.style.getPropertyValue('--parallax-translate-x') !== x)
    node.style.setProperty('--parallax-translate-x', x);
  if (node.style.getPropertyValue('--parallax-translate-y') !== y)
    node.style.setProperty('--parallax-translate-y', y);
}

export function getDirectionAxis(direction: ParallaxDirection): 'x' | 'y' {
  return direction === 'left' || direction === 'right' ? 'x' : 'y';
}

export function getDirectionSign(direction: ParallaxDirection): number {
  return direction === 'down' || direction === 'right' ? 1 : -1;
}

export function targetFromViewport(
  rect: Pick<DOMRectReadOnly, 'top' | 'height'>,
  config: NormalizedParallaxConfig,
  translationY: number,
): MotionValues {
  const viewportHeight = window.innerHeight;
  if (!viewportHeight || !rect.height) return { ...INITIAL_VALUES };
  // Свой translate уже входит в rect: исключаем его, чтобы движение не влияло на свою цель.
  const top = rect.top - translationY;
  const progress = clamp((viewportHeight - top) / (viewportHeight + rect.height), 0, 1);
  const offset = (progress * 2 - 1) * config.distance * getDirectionSign(config.direction);
  return getDirectionAxis(config.direction) === 'x'
    ? { translateX: offset, translateY: 0 }
    : { translateX: 0, translateY: offset };
}
