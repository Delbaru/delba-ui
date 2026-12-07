import { normalizeObserverMargin } from './observer-margin';
import { scheduleLayoutRead } from './layout-read';

/** IntersectionObserver accepts one to four pixel/percentage margins, including negative ones. */
export const isVisibilityMargin = (value: unknown): boolean =>
  normalizeObserverMargin(value) !== null;

/** Configured preparation area for continuous motion; independent of appearance observers. */
export function animationVisibilityMargin(node: Element): string {
  const view = node.ownerDocument.defaultView;
  const value = view
    ?.getComputedStyle(node)
    .getPropertyValue('--t-m-visibility-root-margin')
    .trim();
  return normalizeObserverMargin(value) ?? '100px';
}

type Subscriber = (intersecting: boolean) => void;
type Target = { intersecting: boolean; subscribers: Set<Subscriber> };
type Group = { observer: IntersectionObserver; targets: Map<Element, Target> };
const documents = new WeakMap<Document, Map<string, Group>>();

function subscribeIntersection(node: Element, margin: string, change: Subscriber): () => void {
  const doc = node.ownerDocument;
  const view = doc.defaultView;
  if (!view?.IntersectionObserver) return () => {};
  let groups = documents.get(doc);
  if (!groups) {
    groups = new Map();
    documents.set(doc, groups);
  }
  let group = groups.get(margin);
  if (!group) {
    const targets = new Map<Element, Target>();
    const observer = new view.IntersectionObserver(entries => {
      for (const entry of entries) {
        const target = targets.get(entry.target);
        if (!target || target.intersecting === entry.isIntersecting) continue;
        target.intersecting = entry.isIntersecting;
        for (const subscriber of [...target.subscribers]) subscriber(target.intersecting);
      }
    }, { rootMargin: margin });
    group = { observer, targets };
    groups.set(margin, group);
  }
  const owner = group;
  const registry = groups;
  let target = owner.targets.get(node);
  if (!target) {
    target = { intersecting: false, subscribers: new Set() };
    owner.targets.set(node, target);
    owner.observer.observe(node);
  }
  const current = target;
  current.subscribers.add(change);
  change(current.intersecting);
  return () => {
    current.subscribers.delete(change);
    if (!current.subscribers.size) {
      owner.targets.delete(node);
      owner.observer.unobserve(node);
    }
    if (!owner.targets.size) {
      owner.observer.disconnect();
      registry.delete(margin);
    }
  };
}

/** Shared visibility lifecycle for CSS motion and JS playback; observers belong to the node's realm. */
export function observeAnimationVisibility(
  node: Element,
  change: (visible: boolean) => void,
  margin?: string,
): () => void {
  const doc = node.ownerDocument;
  const view = doc.defaultView;
  let active = true;
  let visible = !view?.IntersectionObserver;
  let published: boolean | undefined;
  let stopIntersection: (() => void) | undefined;
  let cancelRead: (() => void) | undefined;
  const update = () => {
    const next = visible && !doc.hidden;
    if (!active || next === published) return;
    published = next;
    change(next);
  };
  const connect = (resolvedMargin: string) => {
    if (!active) return;
    stopIntersection = subscribeIntersection(node, resolvedMargin, intersecting => {
      visible = intersecting;
      update();
    });
  };
  doc.addEventListener('visibilitychange', update);
  update();
  if (view?.IntersectionObserver) {
    if (margin !== undefined) connect(margin);
    else cancelRead = scheduleLayoutRead(doc, () => {
      const resolved = animationVisibilityMargin(node);
      return () => connect(resolved);
    });
  }
  return () => {
    active = false;
    cancelRead?.();
    stopIntersection?.();
    doc.removeEventListener('visibilitychange', update);
  };
}
