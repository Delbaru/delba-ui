import { clamp01 } from '../utils';
import { prefersReducedMotion } from './motion';
import { type Status, buildTransition, doneTransition, Transition } from './TransitionCore';

/** Длительность из CSS-значения токена (`0.3s`, `300ms`, пусто) в миллисекундах. */
export function parseDurationMs(value: string): number {
  const token = value.trim();

  if (!token) return 0;

  const ms = token.endsWith('ms') ? parseFloat(token) : parseFloat(token) * 1000;

  return Number.isFinite(ms) ? ms : 0;
}

/** Итог группы: прервали хоть одного участника — прервана вся группа. */
export function combineStatus(statuses: readonly Status[]): Status {
  return statuses.some((status) => status === 'interrupted') ? 'interrupted' : 'finished';
}

function toMs(value: CSSNumberish | null | undefined): number {
  if (value === null || value === undefined) return 0;

  return typeof value === 'number' ? value : value.to('ms').value;
}

/**
 * Переход поверх уже запущенных анимаций Web Animations API — дверь, через которую любой глагол
 * кита отдаёт своё движение наружу. Пустой список — ничего не поехало, то есть `Transition.done()`.
 *
 * Почему WAAPI, а не CSS-переход: у него есть точное время (`currentTime`), прогресс, `reverse`,
 * `cancel` и синхронный старт нескольких узлов в одном кадре — на `transitionend` этого нет.
 */
export function createTransition(animations: readonly Animation[]): Transition {
  if (animations.length === 0) return doneTransition();

  const timings = animations.map((animation) => {
    const timing = animation.effect?.getComputedTiming();

    return { delayMs: timing?.delay ?? 0, endMs: toMs(timing?.endTime) };
  });

  const durationMs = timings.reduce((max, timing) => Math.max(max, timing.endMs), 0);
  const delayMs = timings.reduce((min, timing) => Math.min(min, timing.delayMs), Infinity);
  const leadAt = timings.reduce((lead, timing, at) => (timing.endMs > (timings[lead]?.endMs ?? 0) ? at : lead), 0);
  const lead = animations[leadAt];

  const statuses = animations.map((animation) =>
    animation.finished.then<Status, Status>(() => 'finished', () => 'interrupted')
  );

  return buildTransition({
    durationMs: () => durationMs,
    progress: () => (durationMs > 0 && lead ? clamp01(toMs(lead.currentTime) / durationMs) : 1),
    delayMs: () => (Number.isFinite(delayMs) ? delayMs : 0),
    ready: Promise.all(animations.map((animation) => animation.ready)).then(() => undefined, () => undefined),
    finished: Promise.all(statuses).then((list) => ({ status: combineStatus(list) })),
    cancel: () => animations.forEach((animation) => animation.cancel()),
    reverse: () => animations.forEach((animation) => animation.reverse()),
  });
}

/**
 * Длительность и плавность движения из токенов проекта у конкретного узла: `--t-d-*` / `--t-t-f-*`
 * наследуются, поэтому call-site переопределяет их переменной, не трогая кит. При «меньше движения»
 * длительность нулевая — события и `finished` всё равно срабатывают, логика сценария не рвётся.
 */
export function readMotionTiming(
  node: Element,
  tokens: { duration: readonly string[]; easing: readonly string[]; delay?: readonly string[] }
): { duration: number; easing: string; delay: number } {
  const style = getComputedStyle(node);
  const reduced = prefersReducedMotion();
  const first = (names: readonly string[] | undefined): string => {
    for (const name of names ?? []) {
      const value = style.getPropertyValue(name).trim();

      if (value) return value;
    }

    return '';
  };

  return {
    duration: reduced ? 0 : parseDurationMs(first(tokens.duration)),
    delay: reduced ? 0 : parseDurationMs(first(tokens.delay)),
    easing: first(tokens.easing) || 'ease',
  };
}
