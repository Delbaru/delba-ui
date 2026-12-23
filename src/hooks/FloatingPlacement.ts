import type { CSSProperties } from 'react';
import { clamp } from '../core/utils';

export type FloatingPlacement = 'top' | 'right' | 'bottom' | 'left';
export type FloatingAlign = 'start' | 'center' | 'end';
export type FloatingRect = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right' | 'width' | 'height'>;
export type FloatingBounds = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;

export type FloatingStyle = CSSProperties & {
  '--floating-left'?: string;
  '--floating-top'?: string;
};

/**
 * - `fixed` — координаты окна (`position: fixed`), пересчёт на каждой прокрутке; панель не выходит за
 *   края экрана. Тултип и календарь: короткоживущие, рядом с курсором.
 * - `document` — координаты документа (`position: absolute` от offsetParent): прокрутку страницы
 *   браузер двигает вместе с якорем сам, без кадра отставания, а по вертикали панель не зажата
 *   экраном — уходит за край вместе с якорем, а не прилипает к нему. Пересчёт — при изменении
 *   размеров и прокрутке вложенных контейнеров. Якорь в fixed/sticky-предке (шапка, окно) — как `fixed`:
 *   иначе панель уехала бы от прилипшего якоря.
 */
export type FloatingStrategy = 'fixed' | 'document';

export type FloatingSnapshot = {
  placement: FloatingPlacement;
  left: number;
  top: number;
  isPositioned: boolean;
  /** Фактическая система координат: `document` откатывается в `fixed` у закреплённого якоря. */
  strategy: FloatingStrategy;
};

type FloatingPosition = Omit<FloatingSnapshot, 'isPositioned' | 'strategy'>;

export function resolvePlacement(
  preferredPlacement: FloatingPlacement,
  anchorRect: FloatingRect,
  floatingRect: FloatingRect,
  gap: number,
  viewportPadding: number,
  bounds: FloatingBounds,
): FloatingPlacement {
  const spaceTop = anchorRect.top - bounds.top - viewportPadding;
  const spaceRight = bounds.right - anchorRect.right - viewportPadding;
  const spaceBottom = bounds.bottom - anchorRect.bottom - viewportPadding;
  const spaceLeft = anchorRect.left - bounds.left - viewportPadding;

  if (preferredPlacement === 'bottom') {
    return spaceBottom < floatingRect.height + gap && spaceTop > spaceBottom ? 'top' : 'bottom';
  }

  if (preferredPlacement === 'top') {
    return spaceTop < floatingRect.height + gap && spaceBottom > spaceTop ? 'bottom' : 'top';
  }

  if (preferredPlacement === 'right') {
    return spaceRight < floatingRect.width + gap && spaceLeft > spaceRight ? 'left' : 'right';
  }

  return spaceLeft < floatingRect.width + gap && spaceRight > spaceLeft ? 'right' : 'left';
}

export function resolveAlignedPosition(
  placement: FloatingPlacement,
  align: FloatingAlign,
  anchorRect: FloatingRect,
  floatingRect: FloatingRect,
  gap: number,
  viewportPadding: number,
  view: Window,
  clampTop = true,

): FloatingPosition {
  const viewportWidth = view.innerWidth;
  const viewportHeight = view.innerHeight;
  const maxLeft = Math.max(viewportPadding, viewportWidth - floatingRect.width - viewportPadding);
  const maxTop = Math.max(viewportPadding, viewportHeight - floatingRect.height - viewportPadding);

  let left = anchorRect.left;
  let top = anchorRect.bottom + gap;

  if (placement === 'top' || placement === 'bottom') {
    if (align === 'center') {
      left = anchorRect.left + anchorRect.width / 2 - floatingRect.width / 2;
    } else if (align === 'end') {
      left = anchorRect.right - floatingRect.width;
    }

    top = placement === 'top'
      ? anchorRect.top - floatingRect.height - gap
      : anchorRect.bottom + gap;
  } else {
    if (align === 'center') {
      top = anchorRect.top + anchorRect.height / 2 - floatingRect.height / 2;
    } else if (align === 'end') {
      top = anchorRect.bottom - floatingRect.height;
    } else {
      top = anchorRect.top;
    }

    left = placement === 'left'
      ? anchorRect.left - floatingRect.width - gap
      : anchorRect.right + gap;
  }

  return {
    placement,
    left: clamp(left, viewportPadding, maxLeft),
    top: clampTop ? clamp(top, viewportPadding, maxTop) : top,
  };
}

/**
 * Сколько высоты у панели ЕСТЬ на выбранной стороне якоря. Уезжает на корень панели переменной
 * `--floating-available`, а распоряжается ей вёрстка панели (`SharedPopover`: max-height + свой
 * скролл). Без этого высокая панель у нижней кромки экрана не уменьшалась, а КЛАМПИЛАСЬ вверх и
 * накрывала собой якорь: на телефоне 393×660 список стран закрывал и пилюлю кода, и поле телефона.
 */
export function resolveAvailableHeight(
  placement: FloatingPlacement,
  anchorRect: FloatingRect,
  gap: number,
  viewportPadding: number,
  bounds: FloatingBounds,
): number {
  if (placement === 'top') {
    return Math.max(0, anchorRect.top - bounds.top - gap - viewportPadding);
  }

  if (placement === 'bottom') {
    return Math.max(0, bounds.bottom - anchorRect.bottom - gap - viewportPadding);
  }

  // Сбоку от якоря высота панели ограничена только экраном: она стоит вровень с якорем, а не под ним.
  return Math.max(0, bounds.bottom - bounds.top - 2 * viewportPadding);
}
