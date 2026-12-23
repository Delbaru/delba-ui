import { attachDrag, marqueeMotion } from './Marquee.drag';
export { marqueeMotion } from './Marquee.drag';
import type { RefObject } from 'react';
import { observeAnimationVisibility } from '../../core/base/animation-visibility';
import { readMotionDefaultMs } from '../../core/base/motion-config';
import { timeResponse } from '../../core/base/damping';

// Длинный кадр (вкладка в фоне, затык главного потока) не должен отбрасывать ленту скачком.
const MAX_DT_S = 0.1;
const IDLE_SPEED = 0.5;
// Страховка от петли «копий больше — окно шире»: окну ширину даёт раскладка (`contain` в модуле),
// но если потребитель её перебьёт, лента остановится на потолке, а не съест кадр.
const MAX_COPIES = 12;

interface MarqueeSession {
  root: HTMLElement;
  track: HTMLElement;
  live: RefObject<{ speed: number; reverse: boolean; paused: boolean; wake: () => void }>;
  draggable: boolean;
  setCopies: (copies: number) => void;
}

/** A single session owns motion, drag, listeners and their cleanup. */
export function attachMarquee({ root, track, live, draggable, setCopies }: MarqueeSession) {
  const view = root.ownerDocument.defaultView;
  if (!view) return () => {};
  let visible = false;

  // Бросок, пауза и разгон следуют одной настроенной постоянной времени.
  const easeSeconds = readMotionDefaultMs('marquee', 'easeDuration', root) / 1000;

  const motion = { offset: 0, velocity: 0 };
  let period = 0;
  let raf = 0;
  let last = 0;
  let hover = false;
  let focus = false;
  const measure = () => {
    const [first, second] = Array.from(track.children) as HTMLElement[];
    if (!first || !second) return;
    period = second.offsetLeft - first.offsetLeft;
    if (period > 0)
      setCopies(Math.min(MAX_COPIES, Math.max(2, Math.ceil(root.clientWidth / period) + 1)));
  };

  const place = () => {
    if (period > 0) motion.offset = marqueeMotion.wrap(motion.offset, period);
    track.style.transform = `translate3d(${-motion.offset}px, 0, 0)`;
  };

  const target = () => {
    const { speed, reverse, paused } = live.current;
    if (paused || hover || focus) return 0;
    return reverse ? -speed : speed;
  };

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, MAX_DT_S);
    last = now;
    const goal = target();

    if (!drag?.active) {
      motion.velocity += (goal - motion.velocity) * timeResponse(easeSeconds, dt * 1000);
      motion.offset += motion.velocity * dt;
    }

    place();

    const idle = !drag?.active && goal === 0 && Math.abs(motion.velocity) < IDLE_SPEED;
    if (idle) motion.velocity = 0;
    raf = idle || !visible ? 0 : view.requestAnimationFrame(frame);
  };

  const wake = () => {
    if (raf || !visible) return;
    last = view.performance.now();
    raf = view.requestAnimationFrame(frame);
  };
  live.current.wake = wake;
  const drag = draggable ? attachDrag(root, motion, wake) : undefined;

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') hover = true;
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    hover = false;
    wake();
  };
  const onFocusIn = () => {
    focus = true;
  };
  const onFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget;
    if (next instanceof view.Node && root.contains(next)) return;
    focus = false;
    wake();
  };
  const onDragStart = (e: DragEvent) => e.preventDefault();

  const listeners = [
    ['pointerenter', onEnter],
    ['pointerleave', onLeave],
    ['focusin', onFocusIn],
    ['focusout', onFocusOut],
    ['dragstart', onDragStart],
  ] as const;
  for (const [type, fn] of listeners) root.addEventListener(type, fn as EventListener);

  const observer = new view.ResizeObserver(() => {
    measure();
    place();
  });
  observer.observe(root);
  observer.observe(track);
  measure();
  const stopVisibility = observeAnimationVisibility(root, (next) => {
    visible = next;
    if (visible) wake();
    else {
      view.cancelAnimationFrame(raf);
      raf = 0;
    }
  });

  return () => {
    view.cancelAnimationFrame(raf);
    observer.disconnect();
    stopVisibility();
    for (const [type, fn] of listeners) root.removeEventListener(type, fn as EventListener);
    drag?.dispose();
    track.style.transform = '';
    live.current.wake = () => {};
  };
}
