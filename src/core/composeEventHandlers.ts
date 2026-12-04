import type { HTMLAttributes } from 'react';

type Handler<E> = (event: E) => void;

interface Options {
  /** Второй обработчик — действие, которое можно отменить через preventDefault. */
  cancelable?: boolean;
}

export function compose<E extends { defaultPrevented: boolean }>(
  first: Handler<E> | undefined,
  second: Handler<E>,
  options?: Options,
): Handler<E>;
export function compose<E extends { defaultPrevented: boolean }>(
  first: Handler<E> | undefined,
  second: Handler<E> | undefined,
  options?: Options,
): Handler<E> | undefined;
/** Вызывает оба обработчика по порядку. Отменяемое действие включается явно. */
export function compose<E extends { defaultPrevented: boolean }>(
  first: Handler<E> | undefined,
  second: Handler<E> | undefined,
  { cancelable = false }: Options = {},
): Handler<E> | undefined {
  if (!second) return first;
  if (!first && !cancelable) return second;

  return (event) => {
    first?.(event);
    if (!cancelable || !event.defaultPrevented) second(event);
  };
}

type InteractionHandlers<E extends HTMLElement> = Pick<HTMLAttributes<E>,
  'onMouseEnter' | 'onMouseMove' | 'onMouseLeave' | 'onMouseDown' | 'onMouseUp' | 'onClick' | 'onFocus' | 'onBlur'>;

/** Сохраняет пользовательские callbacks при подключении motion и связанных состояний. */
export function composeInteractionHandlers<E extends HTMLElement>(
  internal: InteractionHandlers<E> | undefined,
  user: InteractionHandlers<E>,
): InteractionHandlers<E> {
  return {
    onMouseEnter: compose(internal?.onMouseEnter, user.onMouseEnter),
    onMouseMove: compose(internal?.onMouseMove, user.onMouseMove),
    onMouseLeave: compose(internal?.onMouseLeave, user.onMouseLeave),
    onMouseDown: compose(internal?.onMouseDown, user.onMouseDown),
    onMouseUp: compose(internal?.onMouseUp, user.onMouseUp),
    onClick: compose(internal?.onClick, user.onClick),
    onFocus: compose(internal?.onFocus, user.onFocus),
    onBlur: compose(internal?.onBlur, user.onBlur),
  };
}
