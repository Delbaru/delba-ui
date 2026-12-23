import { clamp01 } from '../utils';

/** Чем кончилось движение: доехало само или его прервали (новым движением, `cancel`, уходом узла). */
export type Status = 'finished' | 'interrupted';

export interface Result {
  status: Status;
}

/** Отметка внутри хода: миллисекунды от старта, доля хода, его начало или конец. */
export type Time = number | `${number}%` | 'start' | 'end';

const FINISHED: Result = { status: 'finished' };

/** Доля хода, на которой стоит отметка: `'start'` → 0, `'end'` → 1, проценты и мс — от длительности. */
export function resolveAtProgress(time: Time, durationMs: number): number {
  if (time === 'start') return 0;
  if (time === 'end') return 1;
  if (typeof time === 'string') return clamp01(parseFloat(time) / 100);
  if (durationMs <= 0) return 1;

  return clamp01(time / durationMs);
}

export interface MotionPart {
  progress: number;
  durationMs: number;
}

/**
 * Один объект на одно движение: его ждут `await`-ом, вешают на него отметки времени, прерывают.
 * `await t` — то же, что `await t.finished`.
 */
export interface Transition extends PromiseLike<Result> {
  /** Движение реально пошло: задержка кончилась, первый кадр отрисован. */
  readonly started: Promise<void>;
  /** Итог. НЕ отклоняется: прерванное движение даёт `{ status: 'interrupted' }`. */
  readonly finished: Promise<Result>;
  /** Выполнить на отметке хода. `'end'` не срабатывает у прерванного движения. */
  at(time: Time, run: () => void): Transition;
  /** Доля хода 0…1 каждый кадр. Кадровый цикл крутится, только пока есть подписчик. */
  on(event: 'progress', run: (progress: number) => void): Transition;
  cancel(): void;
  reverse(): void;
}

// Движок перехода: всё, что знает о времени. Публичный объект поверх него одинаков для WAAPI,
// групп и пустого хода, поэтому группы вкладываются друг в друга без оговорок.
interface TransitionCore {
  durationMs(): number;
  progress(): number;
  /** Задержка до «реально пошло», мс. */
  delayMs(): number;
  /** Движок принял движение (у WAAPI — `animation.ready`). */
  ready: Promise<void>;
  finished: Promise<Result>;
  cancel(): void;
  reverse(): void;
}

const CORES = new WeakMap<Transition, TransitionCore>();

// Часть группы: у чужого объекта (не нашей сборки) времени не спросить — считаем его мгновенным.
export function partOf(transition: Transition): MotionPart {
  const core = CORES.get(transition);

  return core ? { progress: core.progress(), durationMs: core.durationMs() } : { progress: 1, durationMs: 0 };
}

const nextFrame = (run: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else queueMicrotask(run);
};

export function buildTransition(core: TransitionCore): Transition {
  const marks = new Set<{ threshold: number; run: () => void }>();
  const progressListeners = new Set<(progress: number) => void>();
  let running = false;
  let settled: Status | null = null;

  const tick = (): void => {
    running = false;

    // Прерванный ход дальше не идёт: отметки, до которых он не дошёл, не срабатывают.
    if (settled === 'interrupted') {
      marks.clear();
      progressListeners.clear();

      return;
    }

    const progress = settled ? 1 : core.progress();

    for (const listener of progressListeners) listener(progress);

    for (const mark of [...marks]) {
      if (progress < mark.threshold) continue;
      marks.delete(mark);
      mark.run();
    }

    if (settled) {
      progressListeners.clear();

      return;
    }

    if (marks.size > 0 || progressListeners.size > 0) watch();
  };

  // Кадровый цикл крутится, только пока есть кому слушать, — иначе каждый ход держал бы rAF.
  const watch = (): void => {
    if (running) return;

    running = true;
    nextFrame(tick);
  };

  core.finished.then((result) => {
    settled = result.status;
    watch();
  });

  // «Пошло» — это конец задержки, а не постановка в очередь: до неё узел ещё стоит на месте.
  const started = core.ready.then(() => {
    const delayMs = core.delayMs();

    if (delayMs <= 0) return undefined;

    return new Promise<void>((resolve) => {
      marks.add({ threshold: clamp01(delayMs / Math.max(core.durationMs(), 1)), run: resolve });
      core.finished.then(() => resolve());
      watch();
    });
  });

  const transition: Transition = {
    started,
    finished: core.finished,
    at(time, run) {
      if (time === 'start') {
        started.then(run);

        return transition;
      }

      if (time === 'end') {
        core.finished.then((result) => {
          if (result.status === 'finished') run();
        });

        return transition;
      }

      marks.add({ threshold: resolveAtProgress(time, core.durationMs()), run });
      watch();

      return transition;
    },
    on(_event, run) {
      progressListeners.add(run);
      watch();

      return transition;
    },
    cancel: () => core.cancel(),
    reverse: () => core.reverse(),
    then: (onFinished, onRejected) => core.finished.then(onFinished, onRejected),
  };

  CORES.set(transition, core);

  return transition;
}

export function doneTransition(): Transition {
  return buildTransition({
    durationMs: () => 0,
    progress: () => 1,
    delayMs: () => 0,
    ready: Promise.resolve(),
    finished: Promise.resolve(FINISHED),
    cancel: () => undefined,
    reverse: () => undefined,
  });
}

/**
 * `Transition.done()` — ход, которого не было: уже открыто, «меньше движения», нечего двигать.
 * Отметки и `finished` срабатывают, поэтому сценарий пишется одинаково и без проверок «а поехало ли».
 */
export const Transition = { done: doneTransition };
