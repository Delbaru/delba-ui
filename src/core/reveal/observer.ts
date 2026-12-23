import { prefersReducedMotion } from '../base/motion';
import { isRevealCascadeChild, isRevealKey, revealDelays, revealObserverKey, type ResolvedReveal } from './reveal';
import { STATE, type RevealHost, targets, pendingClocks, setState, clearCompletion, scheduleClocks, holdExpired } from './RevealCompletion';
export type { RevealHost } from './RevealCompletion';

export function isRevealHost(node: Element | null): node is RevealHost {
  return node !== null && 'style' in node;
}

const observers = new Map<string, IntersectionObserver>();
const hosts = new Map<RevealHost, { own: Set<Element>; mutations: MutationObserver | null }>();
const pending = new Set<Element>();
let armScheduled = false;

function onScreen(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
}

function prepare(batch: Element[], config: ResolvedReveal) {
  const delays = revealDelays(batch.length, config);
  batch.forEach((el, index) => {
    if (config.stagger !== 0 && isRevealHost(el)) {
      const delay = delays[index] ?? 0;
      el.style.setProperty('--reveal-delay', typeof delay === 'number' ? `${delay}ms` : delay);
    }
    clearCompletion(el);
    setState(el, 'in');
  });
}

function onEntries(entries: IntersectionObserverEntry[], observer: IntersectionObserver) {
  const batches = new Map<RevealHost, { config: ResolvedReveal; items: Element[] }>();

  for (const entry of entries) {
    const el = entry.target;
    const target = targets.get(el);
    if (!target) continue;
    const state = el.getAttribute(STATE);

    if (entry.isIntersecting) {
      if (state !== 'wait') continue;
      const batch = batches.get(target.host) ?? { config: target.config, items: [] };
      batch.items.push(el);
      batches.set(target.host, batch);
      if (target.config.once) observer.unobserve(el);
    } else if (state === 'wait' && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0)) {
      // Выше экрана (перезагрузка посреди страницы, прыжок по якорю) — встаёт на место без хода.
      setState(el, 'done');
      if (target.config.once) observer.unobserve(el);
    } else if (!target.config.once && state !== 'wait') {
      clearCompletion(el);
      setState(el, 'wait');
    }
  }

  batches.forEach(({ config, items }) => {
    items.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    prepare(items, config);
  });
  batches.forEach(({ items }) => items.forEach(el => pendingClocks.add(el)));
  if (pendingClocks.size) scheduleClocks();
}

function observerFor(config: ResolvedReveal): IntersectionObserver {
  const key = revealObserverKey(config);
  let observer = observers.get(key);
  if (!observer) {
    observer = new IntersectionObserver(onEntries, { threshold: config.threshold, rootMargin: config.rootMargin });
    observers.set(key, observer);
  }
  return observer;
}

function flushArmed() {
  armScheduled = false;
  const snapshots = new Map<Document, Set<Element>>();
  // React подключает ref последовательно. Читаем всю пачку до первой записи wait:
  // иначе каждый getAnimations обновляет стили после записи предыдущему участнику.
  const batch = Array.from(pending, (el) => {
    const target = targets.get(el);
    const state = el.getAttribute(STATE);
    const settled = state === 'in' || state === 'done';
    const expired = !state && holdExpired(el, snapshots) && onScreen(el);
    return { el, target, state, settled, expired };
  });
  pending.clear();
  for (const { el, target, state, settled, expired } of batch) {
    if (!target) continue;
    if (!state) setState(el, expired ? 'done' : 'wait');
    if ((!settled && !expired) || !target.config.once) observerFor(target.config).observe(el);
  }
}

function arm(el: Element, host: RevealHost, config: ResolvedReveal) {
  targets.set(el, { host, config, ownsState: !el.hasAttribute(STATE) });
  hosts.get(host)?.own.add(el);
  pending.add(el);
  if (armScheduled) return;
  armScheduled = true;
  // До отрисовки: SSR hold продолжает скрывать цель, дополнительного кадра нет.
  queueMicrotask(flushArmed);
}

function release(el: Element, config: ResolvedReveal) {
  pending.delete(el);
  observers.get(revealObserverKey(config))?.unobserve(el);
  if (targets.get(el)?.ownsState) {
    el.removeAttribute(STATE);
    if (isRevealHost(el)) el.style.removeProperty('--reveal-delay');
  }
  targets.delete(el);
  clearCompletion(el);
}

function syncChildren(host: RevealHost, own: Set<Element>, config: ResolvedReveal) {
  own.forEach((el) => {
    if (el.parentElement !== host || el.hasAttribute('data-reveal-skip') || isRevealKey(el.getAttribute('data-reveal'))) {
      release(el, config);
      own.delete(el);
    }
  });
  // Ребёнок со своим `reveal` ведёт себя сам — иначе два хозяина спорили бы за его состояние.
  Array.from(host.children).forEach((child) => {
    // Именно СВОЙ: `data-reveal` с чужим значением — пометка проекта, хозяина она не отменяет.
    if (!own.has(child) && isRevealCascadeChild(child)) arm(child, host, config);
  });
}

/**
 * Подключает узел к общему наблюдателю. С `stagger` цели — прямые дети; их состав сторожит
 * `MutationObserver`: дети меняются и без рендера владельца (Suspense внутри, дозагрузка списка),
 * а неподключённый ребёнок простоял бы спрятанным до конца страховки.
 */
export function armReveal(host: RevealHost, config: ResolvedReveal) {
  // `start: 'load'` играет CSS с первой отрисовки — наблюдать нечего.
  if (config.start === 'load' || typeof IntersectionObserver === 'undefined' || prefersReducedMotion() || hosts.has(host)) return;
  const own = new Set<Element>();
  hosts.set(host, { own, mutations: null });

  if (config.stagger === 0) {
    arm(host, host, config);
    return;
  }
  syncChildren(host, own, config);
  const mutations = new MutationObserver((records) => {
    const directChildrenChanged = records.some((record) =>
      record.type === 'childList'
        ? record.target === host
        : record.target instanceof Element && record.target.parentElement === host,
    );
    if (directChildrenChanged) syncChildren(host, own, config);
  });
  mutations.observe(host, { childList: true, attributes: true, attributeFilter: ['data-reveal', 'data-reveal-skip'], subtree: true });
  hosts.set(host, { own, mutations });
}

/** Отпускает узел и его детей: наблюдатель держит цели сильной ссылкой, без этого — утечка. */
export function releaseReveal(host: RevealHost) {
  const entry = hosts.get(host);
  if (!entry) return;
  entry.mutations?.disconnect();
  entry.own.forEach((el) => {
    const target = targets.get(el);
    if (target) release(el, target.config);
  });
  hosts.delete(host);
}
