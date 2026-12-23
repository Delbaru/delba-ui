import { prefersReducedMotion } from './motion';

/** Цель прокрутки: узел, объектный `ref` на него или якорь — `'#id'` либо голый `id`. */
export type ScrollTarget = Element | null | undefined | { readonly current: Element | null } | string;

/** Итог движения: доехало или было прервано. */
export type ScrollResult = { status: 'finished' | 'interrupted' };

export interface ScrollToOptions {
  /** Scroll only this viewport (Element/ref/selector); the document and its provider stay still. */
  container?: ScrollTarget;
  /** Положение цели в окне: `'start'` (по умолчанию), `'center'`, `'end'` или `'nearest'`. */
  block?: ScrollLogicalPosition;
  /**
   * Сдвиг конечной позиции у smooth-поверхности; `scroll-margin-top` цели заменяет его.
   * Без провайдера отступ делает только `scroll-margin-top` цели — число в JS прокрутка не берёт.
   */
  offset?: number | string | (() => number);
}

type ProviderScrollOptions = { offset?: number | string | (() => number); block?: ScrollLogicalPosition };

export type ScrollProviderApi = {
  scrollTo(target: Element | string | number, options?: ProviderScrollOptions): void;
  stop?(): void;
  isMoving?(): boolean | undefined;
  getTargetTop?(target: Element | string | number, options?: ProviderScrollOptions): number | null;
};

/** Сколько кадров подряд положение цели и высота документа должны стоять, прежде чем ехать. */
export const SETTLED_FRAMES = 6;
/** Сколько ждать устаканивания раскладки, мс: дольше — едем по тому, что есть. */
export const SETTLE_TIMEOUT_MS = 1200;

export type ScrollRun = { cancel(): void };
export const containerRuns = new WeakMap<Element, ScrollRun>();
export const containerProviders = new WeakMap<Element, ScrollProviderApi>();

export function scrollWithin(element: Element | null, viewport: Element | null, options: ScrollToOptions): Promise<ScrollResult> {
    const view = viewport?.ownerDocument.defaultView;
    if (!element || !viewport || !view || !viewport.contains(element)) return Promise.resolve({ status: 'interrupted' });
    containerRuns.get(viewport)?.cancel();
    const api = containerProviders.get(viewport);
    const block = options.block ?? 'start';
    const bounds = viewport.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    const start = bounds.top + viewport.clientTop;
    const end = start + viewport.clientHeight;
    const above = target.top - start;
    const below = target.bottom - end;
    let delta = block === 'center' ? (above + below) / 2 : block === 'end' ? below : above;
    if (block === 'nearest') {
        if ((above >= 0 && below <= 0) || (above <= 0 && below >= 0)) delta = 0;
        else delta = above < 0 ? above : below;
    }
    const top = Math.max(0, Math.min(viewport.scrollHeight - viewport.clientHeight, viewport.scrollTop + delta));
    const alignment = { block, offset: options.offset };
    if (!api && Math.abs(top - viewport.scrollTop) < 1) return Promise.resolve({ status: 'finished' });
    return new Promise(resolve => {
        let frame = 0;
        let stable = 0;
        let moved = false;
        let finished = false;
        let previous = viewport.scrollTop;
        const started = view.performance.now();
        const finish = (status: ScrollResult['status']) => {
            if (finished) return;
            finished = true;
            view.cancelAnimationFrame(frame);
            if (containerRuns.get(viewport) === run) containerRuns.delete(viewport);
            resolve({ status });
        };
        const run: ScrollRun = { cancel: () => {
            api?.stop?.();
            if (!api) viewport.scrollTo({ top: viewport.scrollTop, behavior: 'instant' });
            finish('interrupted');
        } };
        containerRuns.set(viewport, run);
        if (api) api.scrollTo(element, alignment);
        else viewport.scrollTo({ top, behavior: prefersReducedMotion(view) ? 'instant' : 'smooth' });
        const tick = () => {
            if (!viewport.isConnected || !viewport.contains(element)) { api?.stop?.(); finish('interrupted'); return; }
            const position = viewport.scrollTop;
            moved ||= Math.abs(position - previous) >= 0.5;
            stable = Math.abs(position - previous) < 0.5 ? stable + 1 : 0;
            previous = position;
            const elapsed = view.performance.now() - started;
            const moving = api?.isMoving?.();
            if (stable >= REST_FRAMES && moving !== true) {
                const expected = api?.getTargetTop ? api.getTargetTop(element, alignment) : api ? null : top;
                if (api?.getTargetTop && expected === null) { api.stop?.(); finish('interrupted'); return; }
                const atTarget = expected === null ? moved || elapsed > REST_TIMEOUT_MS : Math.abs(position - expected) < 1;
                if (atTarget) { finish('finished'); return; }
                if (moving === false) { finish('interrupted'); return; }
            }
            if (moving == null && elapsed > SETTLE_TIMEOUT_MS * 2) { api?.stop?.(); finish('interrupted'); return; }
            frame = view.requestAnimationFrame(tick);
        };
        frame = view.requestAnimationFrame(tick);
    });
}

/** Сколько кадров подряд позиция окна стоит, чтобы ход считать доехавшим. */
export const REST_FRAMES = 6;
/** Если за столько мс окно не сдвинулось, хода и не было — мы уже на месте. */
export const REST_TIMEOUT_MS = 300;
