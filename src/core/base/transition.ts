import { clamp01 } from '../utils';
import { type Status, type Result, type MotionPart, partOf, buildTransition, doneTransition, Transition } from './TransitionCore';
import { combineStatus } from './AnimationTransition';
export { parseDurationMs, combineStatus, createTransition, readMotionTiming } from './AnimationTransition';

export { type Status, type Result, type Time, resolveAtProgress, type MotionPart, Transition } from './TransitionCore';

/** Шаг последовательности: готовый переход или отложенный — его создадут, когда дойдёт очередь. */
export type Step = Transition | (() => Transition);

export interface GroupTiming {
  elapsedMs: number;
  durationMs: number;
}

/** Общий ход параллельной группы: длится самое долгое движение, прошло — у самого дальнего. */
export function parallelTiming(parts: readonly MotionPart[]): GroupTiming {
  let elapsedMs = 0;
  let durationMs = 0;

  for (const part of parts) {
    elapsedMs = Math.max(elapsedMs, part.progress * part.durationMs);
    durationMs = Math.max(durationMs, part.durationMs);
  }

  return { elapsedMs, durationMs };
}

/**
 * Общий ход очереди: длительности складываются, пройденное — целиком прошлые шаги плюс кусок
 * текущего. Отложенные шаги своей длины ещё не знают и считаются нулевыми, пока их не создадут.
 */
export function serialTiming(parts: readonly MotionPart[], index: number): GroupTiming {
  let elapsedMs = 0;
  let durationMs = 0;

  parts.forEach((part, at) => {
    durationMs += part.durationMs;

    if (at < index) elapsedMs += part.durationMs;
    else if (at === index) elapsedMs += part.progress * part.durationMs;
  });

  return { elapsedMs, durationMs };
}

/** Доля хода из пройденного и полного времени. Нулевая длительность — ход уже весь позади. */
export function toProgress({ elapsedMs, durationMs }: GroupTiming): number {
  return durationMs > 0 ? clamp01(elapsedMs / durationMs) : 1;
}

/** Общий старт, общий финиш: группа кончилась, когда доехал последний. */
function together(...children: readonly Transition[]): Transition {
  if (children.length === 0) return doneTransition();

  const timing = (): GroupTiming => parallelTiming(children.map(partOf));

  return buildTransition({
    durationMs: () => timing().durationMs,
    progress: () => toProgress(timing()),
    delayMs: () => 0,
    ready: Promise.race(children.map((child) => child.started)),
    finished: Promise.all(children.map((child) => child.finished)).then((results) => ({
      status: combineStatus(results.map((result) => result.status)),
    })),
    cancel: () => children.forEach((child) => child.cancel()),
    reverse: () => children.forEach((child) => child.reverse()),
  });
}

/**
 * По очереди: следующий шаг начинается, когда доехал предыдущий. Прерванный шаг обрывает очередь —
 * остальные не начинаются, иначе прерывание догоняло бы пользователя хвостом чужого движения.
 */
function sequence(...steps: readonly Step[]): Transition {
  if (steps.length === 0) return doneTransition();

  const played: MotionPart[] = [];
  const children: Transition[] = [];
  let index = 0;
  let cancelled = false;
  let reversed = false;

  let markStarted = (): void => undefined;
  const ready = new Promise<void>((resolve) => {
    markStarted = resolve;
  });

  const finished = (async (): Promise<Result> => {
    const statuses: Status[] = [];

    for (const step of steps) {
      if (cancelled) {
        statuses.push('interrupted');
        break;
      }

      const child = typeof step === 'function' ? step() : step;

      children[index] = child;
      child.started.then(markStarted);
      if (reversed) child.reverse();

      const result = await child.finished;

      played[index] = partOf(child);
      statuses.push(result.status);
      index += 1;

      if (result.status === 'interrupted') break;
    }

    markStarted();

    return { status: combineStatus(statuses) };
  })();

  const timing = (): GroupTiming => {
    const current = children[index];
    const parts = [...played];

    if (current) parts[index] = partOf(current);

    return serialTiming(parts, index);
  };

  return buildTransition({
    durationMs: () => timing().durationMs,
    progress: () => toProgress(timing()),
    delayMs: () => 0,
    ready,
    finished,
    cancel: () => {
      cancelled = true;
      children[index]?.cancel();
    },
    reverse: () => {
      reversed = !reversed;
      children[index]?.reverse();
    },
  });
}

/** Сборка переходов: `motion.together(a, b)` и `motion.sequence(a, () => b)`. */
export const motion = { together, sequence };
