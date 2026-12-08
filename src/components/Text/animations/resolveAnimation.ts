import type { ComponentType, ReactNode } from 'react';

import { resolveCounterContent } from './counter/parseContent';
import { animationRegistry } from './registry';
import type {
  AnimationKey,
  AnimationOptions,
  AnimationOptionsMap,
  TextAnimate,
  TextAnimationContext,
} from './types';

export interface ResolvedAnimation {
  active: boolean;
  Inner?: ComponentType<TextAnimationContext<AnimationOptions>>;
  options?: AnimationOptions;
}

type RendererOptions = {
  [Key in AnimationKey]: { key: Key; options: AnimationOptionsMap[Key] };
}[AnimationKey];

/** Translate the Text-owned channels to options for the existing renderer registry. */
function parse(input: TextAnimate | undefined): RendererOptions | undefined {
  const appearance = input?.appearance;
  const hover = input?.hover;
  const change = input?.change;

  if (appearance?.effect === 'counter') {
    const { when, to, start, suffix, grouped, duration } = appearance;
    return {
      key: 'counter',
      options: { to, start, suffix, grouped, duration, trigger: when === 'load' ? 'onLoad' : 'onView' },
    };
  }
  if (hover && hover.effect === 'text_slide') {
    return { key: 'text_slide', options: { duration: hover.duration, hover_color: hover.hover_color, source: hover.source } };
  }
  if (change?.effect === 'counter') {
    const { to, start, suffix, grouped, duration } = change;
    return { key: 'counter', options: { to, start, suffix, grouped, duration, trigger: 'onChange' } };
  }
  if (change?.effect === 'text_reveal') {
    const { effect, ...options } = change;
    return { key: effect, options };
  }
  if (change?.steps && typeof change.current_step === 'number') {
    const { effect, steps, current_step, duration, clip_height } = change;
    return effect === 'text_slide'
      ? { key: 'text_slide', options: { steps, current_step, duration } }
      : { key: 'text_clip', options: { steps, current_step, duration, clip_height } };
  }
  if (change?.effect === 'text_slide') {
    const { by, duration } = change;
    return { key: 'text_slide', options: { mode: 'swap', duration, ...(by ? { by } : {}) } };
  }

  return undefined;
}

/** Effects with their own values still supply the selected value on a native text host. */
export function resolveTextOnlyAnimation(input: TextAnimate | undefined, content: string): string {
  const animation = parse(input);
  if (animation?.key === 'counter') {
    const counter = resolveCounterContent(content, animation.options);
    return counter.hasValue ? counter.text(counter.to) : content;
  }
  if (animation?.key === 'text_slide' || animation?.key === 'text_clip') {
    const { steps, current_step } = animation.options;
    if (steps && current_step !== undefined) return steps[current_step] ?? content;
  }
  return content;
}

/**
 * Резолвит проп анимации в активный плагин из реестра: парсит ключ+опции, проверяет isActive плагина.
 * Pure (без хуков) — Text вызывает один раз и либо рендерит `Inner`, либо контент как есть.
 */
export function resolveAnimation(
  input: TextAnimate | undefined,
  content: ReactNode,
): ResolvedAnimation {
  const animation = parse(input);
  if (!animation) return { active: false };
  const { options } = animation;
  const plugin = animationRegistry[animation.key];

  const active = plugin.isActive ? plugin.isActive(options, content) : true;
  return active ? { active, Inner: plugin.Inner, options } : { active: false };
}
