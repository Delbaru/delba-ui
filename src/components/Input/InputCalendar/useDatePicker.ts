'use client';

import { useCallback, useEffect, useRef, useState, type RefObject, type KeyboardEvent } from 'react';
import { focusWhenReady } from '../../../core/base/focus';
import { calendar } from '#core/Calendar';
import * as dates from '../../../core/fields/date';

export interface UseDatePickerOptions {
  enabled: boolean;
  disabled?: boolean;
  value?: string;
  minValue?: string;
  maxValue?: string;
  rootRef: RefObject<HTMLElement | null>;
  anchorRef?: RefObject<HTMLElement | null>;
  onCommit(value: string): void;
  onValidate(value: string): void;
  onFocus(): void;
}

function asIsoValue(value?: string): string | undefined {
  return dates.parseValue(value ?? '') ?? undefined;
}

/** Owns only Input's popup lifecycle and translates Calendar values to the field model. */
export function useDatePicker({
  enabled,
  disabled = false,
  value,
  minValue,
  maxValue,
  rootRef,
  anchorRef,
  onCommit,
  onValidate,
  onFocus,
}: UseDatePickerOptions) {
  const available = enabled && !disabled;
  const [isOpen, setIsOpen] = useState(false);
  const [openVersion, setOpenVersion] = useState(0);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const validatedValue = useRef<string | null>(null);
  const popupAnchorRef = anchorRef ?? rootRef;
  const calendarFocus = useRef<AbortController | null>(null);
  useEffect(() => () => calendarFocus.current?.abort(), [isOpen, available]);

  useEffect(() => {
    if (!available) setIsOpen(false);
  }, [available]);

  const cancel = useCallback(() => {
    calendarFocus.current?.abort();
    setIsOpen(false);
  }, []);

  const enter = useCallback(() => {
    validatedValue.current = null;
  }, []);

  const close = useCallback(() => {
    cancel();
    const currentValue = value ?? '';
    if (validatedValue.current === currentValue) return;
    validatedValue.current = currentValue;
    onValidate(currentValue);
  }, [cancel, onValidate, value]);

  const open = useCallback(() => {
    if (!available) return;
    enter();
    setOpenVersion((current) => current + 1);
    setIsOpen(true);
    onFocus();
  }, [available, enter, onFocus]);

  const toggle = useCallback(() => {
    if (isOpen) close();
    else open();
  }, [close, isOpen, open]);

  const pick = useCallback(
    (isoValue: string) => {
      if (!available) return;
      const date = dates.parseValue(isoValue);
      const minimum = dates.parseValue(minValue ?? '');
      const maximum = dates.parseValue(maxValue ?? '');
      if (!date || !calendar.isWithinBounds(date, minimum, maximum)) return;
      onCommit(dates.formatDisplay(date));
      cancel();
      onFocus();
    },
    [available, cancel, maxValue, minValue, onCommit, onFocus],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.defaultPrevented || !available) return;

      if (isOpen && event.key === 'Tab' && !event.shiftKey) {
        const firstControl =
          surfaceRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)');
        if (firstControl) {
          event.preventDefault();
          calendarFocus.current?.abort();
          const pending = new AbortController();
          calendarFocus.current = pending;
          void focusWhenReady(firstControl, { signal: pending.signal });
          return;
        }
      }

      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        open();
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        cancel();
      }
    },
    [available, cancel, isOpen, open],
  );

  return {
    available,
    enter,
    open,
    close,
    cancel,
    toggle,
    popup: { visible: available && isOpen, anchorRef: popupAnchorRef, surfaceRef, rootRef },
    keyboard: { handle: handleKeyDown },
    value: asIsoValue(value),
    minValue: asIsoValue(minValue),
    maxValue: asIsoValue(maxValue),
    openVersion,
    pick,
    focus: onFocus,
  };
}
