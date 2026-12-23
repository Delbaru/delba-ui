import { clamp } from '../core/utils';
import { type FloatingPlacement, type FloatingAlign, type FloatingRect, type FloatingBounds, type FloatingStrategy, type FloatingSnapshot, resolvePlacement, resolveAlignedPosition, resolveAvailableHeight } from './FloatingPlacement';

/** Viewport coordinates; anchorRef remains the real document and focus context. */
export type FloatingAnchorPoint = { x: number; y: number };

export function floatingAnchorRect(rect: FloatingRect, point?: FloatingAnchorPoint): FloatingRect {
  if (!point) return rect;
  return { top: point.y, bottom: point.y, left: point.x, right: point.x, width: 0, height: 0 };
}

/** Якорь живёт в fixed/sticky-предке: координаты документа его не догонят при прокрутке страницы. */
function hasPinnedAncestor(node: Element): boolean {
  const view = node.ownerDocument.defaultView;
  if (!view) return false;
  for (let current: Element | null = node; current && current !== node.ownerDocument.documentElement; current = current.parentElement) {
    const position = view.getComputedStyle(current).position;
    if (position === 'fixed' || position === 'sticky') return true;
  }
  return false;
}

/** Смещение от окна к системе offsetParent панели: её `left/top` при `position: absolute`. */
function documentOrigin(floatingNode: HTMLElement): { left: number; top: number } {
  const parent = floatingNode.offsetParent;
  const view = floatingNode.ownerDocument.defaultView;
  if (!view || !(parent instanceof view.HTMLElement)) return { left: -(view?.scrollX ?? 0), top: -(view?.scrollY ?? 0) };
  const rect = parent.getBoundingClientRect();
  return {
    left: rect.left + parent.clientLeft - parent.scrollLeft,
    top: rect.top + parent.clientTop - parent.scrollTop,
  };
}

/** A transformed ancestor establishes the containing block even for fixed panels. */
function fixedContainingBlock(node: HTMLElement): HTMLElement | null {
  const view = node.ownerDocument.defaultView;
  if (!view) return null;
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const style = view.getComputedStyle(parent);
    const transformed = [style.transform, style.perspective, style.filter].some(value => value && value !== 'none');
    if (transformed || /(?:paint|layout|strict|content)/.test(style.contain) || /(?:transform|perspective|filter)/.test(style.willChange)) return parent;
  }
  return null;
}

interface Measurement {
  anchorNode: Element;
  floatingNode: HTMLElement;
  view: Window;
  anchorPoint: FloatingAnchorPoint | undefined;
  boundary: HTMLElement | null | undefined;
  preferredPlacement: FloatingPlacement;
  align: FloatingAlign;
  gap: number;
  viewportPadding: number;
  strategy: FloatingStrategy;
}

export function measureFloating({
  anchorNode, floatingNode, view, anchorPoint, boundary, preferredPlacement, align, gap, viewportPadding, strategy,
}: Measurement): FloatingSnapshot {
  const anchorRect = floatingAnchorRect(anchorNode.getBoundingClientRect(), anchorPoint);
  // Ширину якоря публикуем ДО замера панели: комбобокс тянет список ровно по ширине поля
  // (SharedPopover matchAnchorWidth). Отдай её после getBoundingClientRect — первый кадр
  // посчитается по контентной ширине панели, и кламп у края экрана уедет.
  floatingNode.style.setProperty('--floating-anchor-width', `${Math.round(anchorRect.width)}px`);
  const nextStrategy: FloatingStrategy = strategy === 'document' && !anchorPoint && !hasPinnedAncestor(anchorNode) ? 'document' : 'fixed';
  floatingNode.style.position = nextStrategy === 'document' ? 'absolute' : 'fixed';
  const containingBlock = nextStrategy === 'fixed' ? fixedContainingBlock(floatingNode) : null;
  const blockRect = containingBlock?.getBoundingClientRect();
  const boundaryRect = boundary?.getBoundingClientRect() ?? blockRect;
  const bounds: FloatingBounds = {
    top: Math.max(0, boundaryRect?.top ?? 0),
    bottom: Math.min(view.innerHeight, boundaryRect?.bottom ?? view.innerHeight),
    left: Math.max(0, boundaryRect?.left ?? 0),
    right: Math.min(view.innerWidth, boundaryRect?.right ?? view.innerWidth),
  };
  const viewportAvailable = Math.max(0, bounds.bottom - bounds.top - 2 * viewportPadding);
  // Measure against the whole owner first. A previous/inherited cap below the
  // anchor must not make a tall menu look short and prevent flipping above it.
  floatingNode.style.setProperty('--floating-available', `${Math.round(viewportAvailable)}px`);
  const naturalRect = floatingNode.getBoundingClientRect();
  // В координатах документа сторона не переворачивается: до панели у низа экрана докручивают
  // страницу, а перевёрнутая вверх уходила под липкую шапку и была недоступна.
  const nextPlacement = anchorPoint || nextStrategy === 'document'
    ? preferredPlacement
    : resolvePlacement(preferredPlacement, anchorRect, naturalRect, gap, viewportPadding, bounds);
  const available = anchorPoint || nextStrategy === 'document'
    ? viewportAvailable
    : resolveAvailableHeight(nextPlacement, anchorRect, gap, viewportPadding, bounds);
  floatingNode.style.setProperty('--floating-available', `${Math.round(available)}px`);
  const floatingRect = floatingNode.getBoundingClientRect();
  const viewportPosition = resolveAlignedPosition(nextPlacement, align, anchorRect, floatingRect, gap, viewportPadding, view, nextStrategy === 'fixed');
  // Координаты документа — от offsetParent панели; position ставим до замера: от неё зависит offsetParent.
  if (boundaryRect) {
    viewportPosition.left = clamp(viewportPosition.left, boundaryRect.left + viewportPadding,
      Math.max(boundaryRect.left + viewportPadding, boundaryRect.right - floatingRect.width - viewportPadding));
    viewportPosition.top = clamp(viewportPosition.top, boundaryRect.top + viewportPadding,
      Math.max(boundaryRect.top + viewportPadding, boundaryRect.bottom - floatingRect.height - viewportPadding));
  }
  const origin = nextStrategy === 'document' ? documentOrigin(floatingNode)
    : blockRect && containingBlock ? {
      left: blockRect.left + containingBlock.clientLeft - containingBlock.scrollLeft,
      top: blockRect.top + containingBlock.clientTop - containingBlock.scrollTop,
    } : { left: 0, top: 0 };
  const nextSnapshot = {
    ...viewportPosition,
    left: viewportPosition.left - origin.left,
    top: viewportPosition.top - origin.top,

    isPositioned: true,
    strategy: nextStrategy,
  };

  floatingNode.style.setProperty('--floating-left', `${Math.round(nextSnapshot.left)}px`);
  floatingNode.style.setProperty('--floating-top', `${Math.round(nextSnapshot.top)}px`);
  return nextSnapshot;
}
