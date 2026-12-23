import { motionDefaults } from '../core/base/motion-config';
import type { Perspective3dValues as MotionValues } from './perspective3d';

const MOTION_STYLE_PROPS = [
  '--perspective3d',
  '--perspective3d-rotate-x',
  '--perspective3d-rotate-y',
  '--perspective3d-translate-x',
  '--perspective3d-translate-y',
  '--perspective3d-scale',
  '--perspective3d-translate-z',
  '--perspective3d-transform',
] as const;

export type MotionTarget = HTMLElement | SVGElement;

export type Perspective3dConfig = {
  perspective: number | string;
  follow?: 'element' | 'viewport';
  /** Closest ancestor selector owning pointer and keyboard interaction in element mode. */
  scope?: string;
  max_rotate_x?: number;
  max_rotate_y?: number;
  max_translate_x?: number;
  max_translate_y?: number;
  scale?: number;
  translate_z?: number;
  ease?: number;
  rest_ease?: number;
};

export type Perspective3dInput = number | string | Perspective3dConfig;

type NormalizedPerspective3dConfig = {
  perspective: string;
  follow: 'element' | 'viewport';
  scope?: string;
  maxRotateX: number;
  maxRotateY: number;
  maxTranslateX: number;
  maxTranslateY: number;
  scale: number;
  translateZ: number;
  ease: number;
  restEase: number;
};

const DEFAULT_CONFIG = {
  follow: 'element',
  ...motionDefaults.perspective,
} as const satisfies Omit<NormalizedPerspective3dConfig, 'perspective'>;

export const INITIAL_VALUES: MotionValues = {
  rotateX: 0,
  rotateY: 0,
  translateX: 0,
  translateY: 0,
  scale: 1,
  translateZ: 0,
};

function formatPerspective(value: number | string): string {
  if (typeof value === 'number') {
    return `${value}px`;
  }

  const normalized = value.trim();
  return /^\d+(\.\d+)?$/.test(normalized) ? `${normalized}px` : normalized;
}

export function normalizePerspective3dConfig(
  input: Perspective3dInput | undefined,
): NormalizedPerspective3dConfig | null {
  if (input === undefined || input === null || input === '') {
    return null;
  }

  if (typeof input === 'number' || typeof input === 'string') {
    return {
      perspective: formatPerspective(input),
      ...DEFAULT_CONFIG,
    };
  }

  return {
    perspective: formatPerspective(input.perspective),
    follow: input.follow ?? DEFAULT_CONFIG.follow,
    scope: input.scope,
    maxRotateX: input.max_rotate_x ?? DEFAULT_CONFIG.maxRotateX,
    maxRotateY: input.max_rotate_y ?? DEFAULT_CONFIG.maxRotateY,
    maxTranslateX: input.max_translate_x ?? DEFAULT_CONFIG.maxTranslateX,
    maxTranslateY: input.max_translate_y ?? DEFAULT_CONFIG.maxTranslateY,
    scale: input.scale ?? DEFAULT_CONFIG.scale,
    translateZ: input.translate_z ?? DEFAULT_CONFIG.translateZ,
    ease: input.ease ?? DEFAULT_CONFIG.ease,
    restEase: input.rest_ease ?? DEFAULT_CONFIG.restEase,
  };
}

export function applyMotionValues(node: MotionTarget, values: MotionValues) {
  node.style.setProperty('--perspective3d-rotate-x', `${values.rotateX.toFixed(3)}deg`);
  node.style.setProperty('--perspective3d-rotate-y', `${values.rotateY.toFixed(3)}deg`);
  node.style.setProperty('--perspective3d-translate-x', `${values.translateX.toFixed(3)}px`);
  node.style.setProperty('--perspective3d-translate-y', `${values.translateY.toFixed(3)}px`);
  node.style.setProperty('--perspective3d-scale', values.scale.toFixed(4));
  node.style.setProperty('--perspective3d-translate-z', `${values.translateZ.toFixed(3)}px`);
}

export function clearMotionStyles(node: MotionTarget | null) {
  if (!node) return;

  for (const prop of MOTION_STYLE_PROPS) {
    node.style.removeProperty(prop);
  }
}
