'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { FloatingPlacement, FloatingAlign, FloatingStyle, FloatingStrategy, FloatingSnapshot } from './FloatingPlacement';
import { type FloatingAnchorPoint, measureFloating } from './FloatingMeasurement';
export { type FloatingAnchorPoint, floatingAnchorRect } from './FloatingMeasurement';
export type { FloatingPlacement, FloatingAlign, FloatingStrategy } from './FloatingPlacement';

type UseAnchoredFloatingOptions = {
  anchorRef: RefObject<Element | null>;
  anchorPoint?: FloatingAnchorPoint;
  /** A fixed surface remains inside this owner even when it has no transform/ARIA modal role. */
  boundaryRef?: RefObject<HTMLElement | null>;
  floatingRef: RefObject<HTMLElement | null>;
  isActive: boolean;
  placement?: FloatingPlacement;
  align?: FloatingAlign;
  gap?: number;
  viewportPadding?: number;
  /**
   * Не уводить элемент за экран (на HIDDEN_POSITION) при деактивации, а оставлять на последней
   * вычисленной позиции. Нужно для плавного fade-out: иначе элемент мгновенно «телепортируется»
   * за экран и анимация исчезновения не видна. До первого позиционирования всё равно прячем.
   */
  keepPositionWhenInactive?: boolean;
  /** Система координат панели (см. `FloatingStrategy`). По умолчанию `fixed`. */
  strategy?: FloatingStrategy;
};

const HIDDEN_POSITION = -9999;

function areSnapshotsEqual(left: FloatingSnapshot, right: FloatingSnapshot) {
  return left.placement === right.placement
    && left.isPositioned === right.isPositioned
    && Math.round(left.left) === Math.round(right.left)
    && Math.round(left.top) === Math.round(right.top)
    && left.strategy === right.strategy;
}

export function useAnchoredFloating({
  anchorRef,
  anchorPoint,
  boundaryRef,
  floatingRef,
  isActive,
  placement: preferredPlacement = 'bottom',
  align = 'start',
  gap = 8,
  viewportPadding = 8,
  keepPositionWhenInactive = false,
  strategy = 'fixed',
}: UseAnchoredFloatingOptions) {
  const frameRef = useRef<{ view: Window; id: number } | null>(null);
  const connection = useRef<{
    anchor: Element;
    floating: HTMLElement;
    view: Window;
    schedule(): void;
    dispose(): void;
  } | null>(null);
  const hasEverPositionedRef = useRef(false);
  // Фактическая система координат последнего замера — для фильтра прокрутки без ре-рендера.
  const strategyRef = useRef<FloatingStrategy>(strategy);
  const [snapshot, setSnapshot] = useState<FloatingSnapshot>({
    placement: preferredPlacement,
    left: HIDDEN_POSITION,
    top: HIDDEN_POSITION,
    isPositioned: false,
    strategy,
  });

  const updatePosition = useCallback(() => {
    const anchorNode = anchorRef.current;
    const floatingNode = floatingRef.current;
    const view = anchorNode?.ownerDocument.defaultView;
    if (!isActive || !anchorNode || !floatingNode || !view) return;
    // A portal can move documents after its anchor; wait for both refs to agree.
    if (floatingNode.ownerDocument !== anchorNode.ownerDocument) return;

    const nextSnapshot = measureFloating({
      anchorNode, floatingNode, view, anchorPoint, boundary: boundaryRef?.current,
      preferredPlacement, align, gap, viewportPadding, strategy,
    });
    strategyRef.current = nextSnapshot.strategy;
    hasEverPositionedRef.current = true;

    setSnapshot((currentSnapshot) => (
      areSnapshotsEqual(currentSnapshot, nextSnapshot) ? currentSnapshot : nextSnapshot
    ));
  }, [align, anchorRef, anchorPoint?.x, anchorPoint?.y, boundaryRef, floatingRef, gap, isActive, preferredPlacement, strategy, viewportPadding]);
  const updateRef = useRef(updatePosition);
  updateRef.current = updatePosition;


  const scheduleUpdatePosition = useCallback(() => {
    const view = anchorRef.current?.ownerDocument.defaultView;
    if (!view) return;
    if (frameRef.current !== null) return;

    frameRef.current = {
      view,
      id: view.requestAnimationFrame(() => {
        frameRef.current = null;
        updateRef.current();
      }),
    };
  }, [anchorRef]);

  useLayoutEffect(() => {
    updatePosition();
  });

  useEffect(() => {
    if (!isActive) {
      setSnapshot((currentSnapshot) => (
        currentSnapshot.isPositioned ? { ...currentSnapshot, isPositioned: false } : currentSnapshot
      ));
    }
  }, [isActive]);

  // Refs can change targets after a commit without changing the ref object itself.
  useEffect(() => {
    const anchorNode = anchorRef.current;
    const floatingNode = floatingRef.current;
    const view = anchorNode?.ownerDocument.defaultView;
    const previous = connection.current;
    const unchanged = previous?.anchor === anchorNode && previous?.floating === floatingNode
      && previous?.view === view && previous?.schedule === scheduleUpdatePosition;
    if (isActive && unchanged) return;
    previous?.dispose();
    connection.current = null;
    if (!isActive || !anchorNode || !floatingNode || !view) return;

    const resizeObserver = view.ResizeObserver ? new view.ResizeObserver(scheduleUpdatePosition) : null;
    resizeObserver?.observe(anchorNode);
    resizeObserver?.observe(floatingNode);
    if (boundaryRef?.current) resizeObserver?.observe(boundaryRef.current);

    // Capture includes nested native scrollers, not just the page viewport. В координатах документа
    // прокрутку самой страницы браузер отрабатывает сам — пересчёт только у вложенных контейнеров.
    const handleScroll = (event: Event) => {
      if (strategyRef.current === 'document' && event.target === anchorNode.ownerDocument) return;
      scheduleUpdatePosition();
    };
    view.addEventListener('resize', scheduleUpdatePosition);
    view.addEventListener('scroll', handleScroll, true);


    const dispose = () => {
      if (frameRef.current !== null) {
        frameRef.current.view.cancelAnimationFrame(frameRef.current.id);
        frameRef.current = null;
      }

      resizeObserver?.disconnect();
      view.removeEventListener('resize', scheduleUpdatePosition);
      view.removeEventListener('scroll', handleScroll, true);

    };
    connection.current = { anchor: anchorNode, floating: floatingNode, view, schedule: scheduleUpdatePosition, dispose };
  });

  useEffect(() => () => {
    connection.current?.dispose();
    connection.current = null;
  }, []);

  // При деактивации обычно прячем за экран (анти-флэш до первого замера). С keepPositionWhenInactive
  // оставляем последнюю позицию — чтобы был виден fade-out (но до первого замера всё равно прячем).
  const shouldUseResolvedPosition = snapshot.isPositioned
    || (keepPositionWhenInactive && hasEverPositionedRef.current);
  const resolvedLeft = shouldUseResolvedPosition ? snapshot.left : HIDDEN_POSITION;
  const resolvedTop = shouldUseResolvedPosition ? snapshot.top : HIDDEN_POSITION;

  const style: FloatingStyle = {
    position: snapshot.strategy === 'document' ? 'absolute' : 'fixed',
    left: anchorPoint ? `${Math.round(resolvedLeft)}px` : 'var(--floating-left)',
    top: anchorPoint ? `${Math.round(resolvedTop)}px` : 'var(--floating-top)',
    '--floating-left': `${Math.round(resolvedLeft)}px`,
    '--floating-top': `${Math.round(resolvedTop)}px`,
  };

  return {
    placement: snapshot.placement,
    isPositioned: snapshot.isPositioned,
    /** Фактическая система координат: `document` у закреплённого якоря становится `fixed`. */
    strategy: snapshot.strategy,
    style,
    updatePosition,
  };
}
