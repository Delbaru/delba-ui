// Пока палец сдвинулся меньше — это клик по ссылке внутри, а не перетаскивание.
const DRAG_START_PX = 6;
// Скорость броска берётся по последним движениям, а не по всему жесту: остановился и отпустил — не бросил.
const FLING_WINDOW_MS = 100;
const MAX_FLING = 4000;
const DRAGGING_STATE = 'dragging';

function addStateToken(node: HTMLElement, token: string) {
  const states = new Set((node.getAttribute('state') ?? '').split(/\s+/).filter(Boolean));
  states.add(token);
  node.setAttribute('state', [...states].join(' '));
}

function removeStateToken(node: HTMLElement, token: string) {
  const states = (node.getAttribute('state') ?? '').split(/\s+/).filter((state) => state !== token);
  if (states.length) node.setAttribute('state', states.join(' '));
  else node.removeAttribute('state');
}

/** Cyclic coordinates and recent-sample inertia, independent of the DOM clock. */
export const marqueeMotion = {
  wrap(offset: number, period: number) {
    return ((offset % period) + period) % period;
  },
  fling(first: { t: number; x: number }, last: { t: number; x: number }) {
    const elapsed = last.t - first.t;
    if (elapsed <= 0) return 0;
    const velocity = -((last.x - first.x) / elapsed) * 1000;
    return Math.max(-MAX_FLING, Math.min(MAX_FLING, velocity));
  },
};

interface Motion {
  offset: number;
  velocity: number;
}

export function attachDrag(root: HTMLElement, motion: Motion, wake: () => void) {
  const drag = {
    id: -1,
    pending: false,
    active: false,
    x: 0,
    from: 0,
    moved: false,
    samples: [] as { t: number; x: number }[],
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    Object.assign(drag, {
      id: e.pointerId,
      pending: true,
      active: false,
      x: e.clientX,
      from: motion.offset,
      moved: false,
      samples: [{ t: e.timeStamp, x: e.clientX }],
    });
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== drag.id || !drag.pending) return;
    const dx = e.clientX - drag.x;

    if (!drag.active) {
      if (Math.abs(dx) < DRAG_START_PX) return;
      drag.active = true;
      drag.moved = true;
      motion.velocity = 0;
      root.setPointerCapture(e.pointerId);
      addStateToken(root, DRAGGING_STATE);
      wake();
    }

    motion.offset = drag.from - dx;
    drag.samples.push({ t: e.timeStamp, x: e.clientX });
    while (drag.samples.length > 2 && e.timeStamp - (drag.samples[0]?.t ?? 0) > FLING_WINDOW_MS)
      drag.samples.shift();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.type === 'lostpointercapture' && e.target !== root) return;
    if (e.pointerId !== drag.id) return;
    const [first] = drag.samples;
    const lastSample = drag.samples[drag.samples.length - 1];

    if (
      e.type === 'pointerup' &&
      drag.active &&
      first &&
      lastSample &&
      lastSample.t > first.t &&
      e.timeStamp - lastSample.t < FLING_WINDOW_MS
    ) {
      motion.velocity = marqueeMotion.fling(first, lastSample);
    }

    if (drag.active) removeStateToken(root, DRAGGING_STATE);
    Object.assign(drag, { id: -1, pending: false, active: false });
    if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    wake();
  };

  // Клик, которым закончилось перетаскивание, — не клик по ссылке внутри.
  const onClick = (e: MouseEvent) => {
    if (!drag.moved) return;
    drag.moved = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const listeners = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerUp],
    ['lostpointercapture', onPointerUp],
  ] as const;
  for (const [type, fn] of listeners) root.addEventListener(type, fn);
  root.addEventListener('click', onClick, true);

  return {
    get active() { return drag.active; },
    dispose() {
      for (const [type, fn] of listeners) root.removeEventListener(type, fn);
      if (drag.id >= 0 && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id);
      root.removeEventListener('click', onClick, true);
      removeStateToken(root, DRAGGING_STATE);
    },
  };
}
