import { prefersReducedMotion } from './motion';
import { type ScrollTarget, type ScrollResult, type ScrollToOptions, type ScrollProviderApi, SETTLED_FRAMES, SETTLE_TIMEOUT_MS, type ScrollRun, containerRuns, containerProviders, scrollWithin, REST_FRAMES, REST_TIMEOUT_MS } from './ContainerScroll';
export { type ScrollTarget, type ScrollResult, type ScrollToOptions, type ScrollProviderApi, SETTLED_FRAMES, SETTLE_TIMEOUT_MS } from './ContainerScroll';

/** Якорь без решётки: `'#question-1'` и `'question-1'` — один id. */
export function anchorId(anchor: string): string {
  return anchor.startsWith('#') ? anchor.slice(1) : anchor;
}

/** Узел цели: `ref` и якорь разворачиваются, пустое значение — `null`. */
export function resolveScrollTarget(target: ScrollTarget, owner?: Document): Element | null {
  if (!target) return null;

  if (typeof target === 'string') return (owner ?? (typeof document === 'undefined' ? undefined : document))?.getElementById(anchorId(target)) ?? null;

  return 'current' in target ? target.current : target;
}

/**
 * Подпись раскладки: где стоит цель и какой высоты документ. Меняется, пока соседи раскрываются
 * или догружается контент, — ехать в этот момент бесполезно, приедешь мимо.
 */
export function layoutSignature(element: Element): string {
  return `${Math.round(element.getBoundingClientRect().top + window.scrollY)}:${document.documentElement.scrollHeight}`;
}

/** Счёт устоявшихся кадров: копится только у существующей цели на неизменном месте. */
export function nextStableFrames(hasElement: boolean, positionUnchanged: boolean, stableFrames: number): number {
  return hasElement && positionUnchanged ? stableFrames + 1 : 0;
}

/** Пора стартовать: раскладка устоялась или отведённое на устаканивание время вышло. */
export function settledForLaunch(hasElement: boolean, stableFrames: number, elapsedMs: number): boolean {
  return hasElement && (stableFrames >= SETTLED_FRAMES || elapsedMs > SETTLE_TIMEOUT_MS);
}

/** Цель так и не появилась и не устоялась вдвое дольше отведённого — ехать не к чему. */
export function gaveUpWaiting(elapsedMs: number): boolean {
  return elapsedMs > SETTLE_TIMEOUT_MS * 2;
}

let active: ScrollRun | null = null;
let provider: ScrollProviderApi | null = null;

/** Провайдер отдаёт себя двери ядра: вызывает один раз при монтировании, при размонтировании снимает. */
export function registerScrollProvider(api: ScrollProviderApi, viewport?: Element): void {
  if (viewport) containerProviders.set(viewport, api);
  else provider = api;
}

/** Снимает только свою регистрацию: смонтировавшийся позже провайдер не затирается уходом прежнего. */
export function unregisterScrollProvider(api: ScrollProviderApi, viewport?: Element): void {
  if (viewport) {
    if (containerProviders.get(viewport) !== api) return;
    containerRuns.get(viewport)?.cancel();
    containerProviders.delete(viewport);
  } else if (provider === api) {
    cancelActiveScroll();
    provider = null;
  }
}

export function cancelActiveScroll(): void {
  const previous = active;
  active = null;
  previous?.cancel();
}

function waitForScrollRest(resolve: (result: ScrollResult) => void, api?: ScrollProviderApi, target?: Element, options?: ScrollToOptions): void {
  const startedAt = performance.now();
  let cancelled = false;
  let frame = 0;
  let lastY = window.scrollY;
  let moved = false;
  let restFrames = 0;

  active = {
    cancel: () => {
      cancelled = true;
      api?.stop?.();
      if (!api) window.scrollTo({ top: window.scrollY, left: window.scrollX, behavior: 'instant' });
      window.cancelAnimationFrame(frame);
      resolve({ status: 'interrupted' });
    },
  };

  const tick = () => {
    if (cancelled) return;

    if (target && !target.isConnected) {
      active = null;
      api?.stop?.();
      resolve({ status: 'interrupted' });
      return;
    }

    const y = window.scrollY;

    moved = moved || y !== lastY;
    restFrames = y === lastY ? restFrames + 1 : 0;
    lastY = y;

    if (!api?.isMoving?.() && restFrames >= REST_FRAMES && (moved || performance.now() - startedAt > REST_TIMEOUT_MS)) {
      active = null;
      const expected = target ? api?.getTargetTop?.(target, options) : undefined;
      resolve({ status: expected === null || typeof expected === 'number' && Math.abs(y - expected) >= 1 ? 'interrupted' : 'finished' });
      return;
    }

    frame = window.requestAnimationFrame(tick);
  };

  frame = window.requestAnimationFrame(tick);
}

function launchFlight(element: Element, options: ScrollToOptions, resolve: (result: ScrollResult) => void): void {
  const api = provider;

  if (api) {
    const alignment = options.offset !== undefined || options.block !== undefined
      ? { offset: options.offset, block: options.block }
      : undefined;
    api.scrollTo(element, alignment);
  } else {
    // Нативный ход ведёт браузер; отступ под шапку берётся из `scroll-margin-top` цели.
    element.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: options.block ?? 'start',
    });
  }

  waitForScrollRest(resolve, api ?? undefined, element, options);
}

/** Wait for a stable layout, then scroll through the surface's engine or native scrolling. */
export function scrollTo(target: ScrollTarget, options: ScrollToOptions = {}): Promise<ScrollResult> {
  if (typeof document === 'undefined') return Promise.resolve<ScrollResult>({ status: 'interrupted' });
  if (options.container !== undefined) {
    const viewport = resolveScrollTarget(options.container);
    return scrollWithin(resolveScrollTarget(target, viewport?.ownerDocument), viewport, options);
  }

  cancelActiveScroll();

  return new Promise<ScrollResult>((resolve) => {
    const startedAt = performance.now();
    let cancelled = false;
    let frame = 0;
    let lastSignature = '';
    let stableFrames = 0;

    active = {
      cancel: () => {
        cancelled = true;
        window.cancelAnimationFrame(frame);
        resolve({ status: 'interrupted' });
      },
    };

    const tick = () => {
      if (cancelled) return;

      const element = resolveScrollTarget(target);
      const signature = element ? layoutSignature(element) : '';
      stableFrames = nextStableFrames(element !== null, signature === lastSignature, stableFrames);
      lastSignature = signature;

      const elapsedMs = performance.now() - startedAt;

      if (element && settledForLaunch(true, stableFrames, elapsedMs)) {
        launchFlight(element, options, resolve);
        return;
      }

      if (gaveUpWaiting(elapsedMs)) {
        active = null;
        resolve({ status: 'interrupted' });
        return;
      }

      frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
  });
}
