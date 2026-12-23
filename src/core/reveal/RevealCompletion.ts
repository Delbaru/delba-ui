import styles from './Reveal.module.scss';
import { MOTION_END_BUFFER_MS, readMotionMs } from '../base/motion';
import type { ResolvedReveal } from './reveal';

// Состояние цели — атрибутом, а не классом React: его пишет наблюдатель, рендер о нём не знает.
// нет → до гидрации (прячет страховочная анимация `ui-reveal-hold`), wait → ждёт экрана,
// in → идёт ход, done → доехал: анимация и will-change сняты, узел снова живёт своими стилями.
export const STATE = 'data-reveal-state';
const HOLD = styles['ui-reveal-hold'];

export type RevealHost = HTMLElement | SVGElement;

type Target = { host: RevealHost; config: ResolvedReveal; ownsState: boolean };
export const targets = new Map<Element, Target>();
const timers = new Map<Element, ReturnType<typeof setTimeout>>();
const animations = new Map<Element, Animation>();
export const pendingClocks = new Set<Element>();
let clockFrame = 0;
let clockTask: ReturnType<typeof setTimeout> | undefined;

export const setState = (el: Element, state: 'wait' | 'in' | 'done') => el.setAttribute(STATE, state);

export function clearCompletion(el: Element) {
  pendingClocks.delete(el);
  if (!pendingClocks.size) {
    cancelAnimationFrame(clockFrame);
    clearTimeout(clockTask);
    clockFrame = 0;
    clockTask = undefined;
  }
  animations.delete(el);
  const timer = timers.get(el);
  if (timer === undefined) return;
  clearTimeout(timer);
  timers.delete(el);
}

function flushClocks() {
  clockTask = undefined;
  const batch = [...pendingClocks].filter(el => targets.has(el) && el.getAttribute(STATE) === 'in');
  pendingClocks.clear();
  const clocks = new Map<Element, Animation>();
  const custom = new Set<Element>();
  const docs = new Set(batch.map(el => el.ownerDocument));
  for (const doc of docs) {
    if (typeof doc.getAnimations !== 'function') continue;
    for (const animation of doc.getAnimations()) {
      if (!(animation instanceof CSSAnimation) || !(animation.effect instanceof KeyframeEffect) || !(animation.effect.target instanceof Element)) continue;
      if (isEntryAnimation(animation)) clocks.set(animation.effect.target, animation);
      else custom.add(animation.effect.target);
    }
  }
  for (const el of batch) {
    const clock = clocks.get(el);
    if (!clock && !custom.has(el) && typeof el.ownerDocument.getAnimations === 'function') {
      // CSS убрал ход или он отменён до регистрации часов: видимого движения уже нет.
      setState(el, 'done');
    } else watchCompletion(el, clock);
  }
}

export function scheduleClocks() {
  if (clockFrame || clockTask !== undefined) return;
  // rAF -> task: проверка после layout/paint, а не ещё один forced style внутри IO.
  // CSS стартует от записи in сразу; очередь нужна только для служебного завершения.
  clockFrame = requestAnimationFrame(() => {
    clockFrame = 0;
    clockTask = setTimeout(flushClocks, 0);
  });
}

function watchCompletion(el: Element, animation?: Animation) {
  if (!targets.has(el) || el.getAttribute(STATE) !== 'in') return;
  if (animation && 'finished' in animation) {
    animations.set(el, animation);
    void animation.finished.then(() => {
      if (animations.get(el) !== animation) return;
      animations.delete(el);
      if (el.getAttribute(STATE) === 'in') setState(el, 'done');
    }, () => {
      if (animations.get(el) !== animation) return;
      animations.delete(el);
      // CSS мог отменить или заменить ход. Старое завершение не должно закрыть новый.
      const current = el.getAnimations().filter(item => item.playState !== 'idle');
      const replacement = current.find(isEntryAnimation);
      if (replacement || current.length) watchCompletion(el, replacement);
      else if (el.getAttribute(STATE) === 'in') setState(el, 'done');
    });
    return;
  }
  // Нет native clock или CSS заменил рецепт: сохраняем scoped duration/delay и страховку.
  const ms = readMotionMs(el, 'animation');
  timers.set(el, setTimeout(() => {
    timers.delete(el);
    if (el.getAttribute(STATE) === 'in') setState(el, 'done');
  }, ms + MOTION_END_BUFFER_MS));
}

function isEntryAnimation(animation: Animation): boolean {
  return animation instanceof CSSAnimation && animation.animationName === styles['ui-reveal'] && animation.playState !== 'idle';
}

// Страховка без JS кончилась раньше, чем пришёл JS (медленная гидрация): элемент уже виден, и
// прятать его заново — то самое «видно → пропало → видно». Нет getAnimations — считаем, что идёт.
export function holdExpired(el: Element, snapshots: Map<Document, Set<Element>>): boolean {
  const doc = el.ownerDocument;
  if (typeof doc.getAnimations !== 'function') {
    if (typeof el.getAnimations !== 'function') return false;
    return !el.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === HOLD);
  }
  let held = snapshots.get(doc);
  if (!held) {
    held = new Set<Element>();
    for (const animation of doc.getAnimations()) {
      if (animation instanceof CSSAnimation && animation.animationName === HOLD &&
          animation.effect instanceof KeyframeEffect && animation.effect.target instanceof Element) {
        held.add(animation.effect.target);
      }
    }
    snapshots.set(doc, held);
  }
  return !held.has(el);
}
