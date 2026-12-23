'use client';

import { useCallback, useId, useRef, useState, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { MOTION_END_BUFFER_MS, prefersReducedMotion } from '#core';
import { readMotionTimeMs } from '../../../core/base/timing';
import { acquireScrollLock } from '../scroll-lock';
import { useOpeningFrames } from './useOpeningFrames';
import { useModalTargets } from './useModalTargets';
import { EXIT_FALLBACK_TIMING } from './ModalProvider.config';
import type { PresentModalOptions } from './ModalProvider.types';
import type { ModalRuntime } from './ModalProvider.context';
export { ModalContext, ModalRuntimeContext, ModalDeclarationsContext, useModal, useModalAction, useModalRuntime, useModalRegistry } from './ModalProvider.context';

type StackItem = {
  id: string;
  node: ReactNode;
  options: PresentModalOptions & { requestClose?: () => void };
  open: boolean;
  declarative: boolean;
  suspended: boolean;
};

export function useModalStack() {
  const [stack, setStack] = useState<StackItem[]>([]);
  const stackRef = useRef<StackItem[]>([]);
  const closingRef = useRef(new Set<string>());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const idRef = useRef(0);
  const baseId = useId();
  const hasModals = stack.some(item => !item.suspended);
  const { targets, attach } = useModalTargets();

  // Closing windows stay in the stack until their exit finishes, so their lock stays too.
  useLayoutEffect(() => {
    if (!hasModals) return;
    return acquireScrollLock(document);
  }, [hasModals]);

  const updateStack = useCallback((update: (current: StackItem[]) => StackItem[]) => {
    const next = update(stackRef.current);
    stackRef.current = next;
    setStack(next);
  }, []);

  const enter = useCallback((id: string) => {
    if (closingRef.current.has(id)) return;
    updateStack((items) =>
      items.map((item) => (item.id === id && !item.suspended ? { ...item, open: true } : item)),
    );
  }, [updateStack]);
  const { cancelOpening, scheduleOpening } = useOpeningFrames(enter);

  useLayoutEffect(() => () => {
    for (const timer of timersRef.current.values()) clearTimeout(timer);
    timersRef.current.clear();
  }, []);

  const remove = useCallback(
    (id: string) => {
      cancelOpening(id);
      const timer = timersRef.current.get(id);
      if (timer) clearTimeout(timer);
      timersRef.current.delete(id);
      closingRef.current.delete(id);
      updateStack((current) =>
        current.some((item) => item.id === id) ? current.filter((item) => item.id !== id) : current,
      );
    },
    [cancelOpening, updateStack],
  );

  const exitAfter = useCallback(
    (id: string, duration: number) => {
      const timer = timersRef.current.get(id);
      if (timer) clearTimeout(timer);
      timersRef.current.set(
        id,
        setTimeout(() => remove(id), duration),
      );
    },
    [remove],
  );

  const closeById = useCallback(
    (id: string) => {
      const item = stackRef.current.find((entry) => entry.id === id);
      if (!item || closingRef.current.has(id)) return;
      closingRef.current.add(id);
      cancelOpening(id);
      updateStack((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, open: false } : entry)),
      );
      // Modal reports its computed exit; plain presented nodes use the configured shared timing.
      const view = typeof window === 'undefined' ? null : window;
      const fallbackDuration =
        !view || prefersReducedMotion(view)
          ? 0
          : readMotionTimeMs(EXIT_FALLBACK_TIMING, view.document);
      const exitFallback = fallbackDuration + MOTION_END_BUFFER_MS;
      exitAfter(id, exitFallback);
      item.options.onClose?.();
    },
    [cancelOpening, updateStack, exitAfter],
  );

  const dismissById = useCallback(
    (id: string) => {
      const item = stackRef.current.find((entry) => entry.id === id);
      if (item?.options.requestClose) item.options.requestClose();
      else closeById(id);
    },
    [closeById],
  );

  const show = useCallback(
    (id: string, node: ReactNode, options: StackItem['options'], declarative = false, suspended = false) => {
      cancelOpening(id);
      const timer = timersRef.current.get(id);
      if (timer) clearTimeout(timer);
      timersRef.current.delete(id);
      closingRef.current.delete(id);
      updateStack((current) =>
        options.stackBehavior === 'replace'
          ? [{ id, node, options, open: false, declarative, suspended }]
          : [...current, { id, node, options, open: false, declarative, suspended }],
      );
      if (!suspended) scheduleOpening(id);
    },
    [cancelOpening, scheduleOpening, updateStack],
  );

  const present = useCallback(
    (node: ReactNode, options: PresentModalOptions = {}) => {
      const id = `${baseId}-${(idRef.current += 1)}`;
      show(id, node, options);
      return () => dismissById(id);
    },
    [baseId, dismissById, show],
  );

  const sync = useCallback(
    (id: string, open: boolean, requestClose: () => void, suspended = false) => {
      const item = stackRef.current.find((entry) => entry.id === id);
      if (!open) {
        if (suspended || item?.suspended) {
          if (item) remove(id);
        } else closeById(id);
        return;
      }
      if (!item) {
        show(id, null, { requestClose }, true, suspended);
        return;
      }
      if (item.options.requestClose === requestClose && item.suspended === suspended && !closingRef.current.has(id)) return;
      const timer = timersRef.current.get(id);
      if (timer) clearTimeout(timer);
      timersRef.current.delete(id);
      const reopening = closingRef.current.delete(id) || item.suspended;
      if (suspended) cancelOpening(id);
      updateStack((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, options: { requestClose }, suspended, open: reopening || suspended ? false : item.open }
            : item,
        ),
      );
      if (reopening && !suspended) scheduleOpening(id);
    },
    [cancelOpening, closeById, remove, scheduleOpening, show, updateStack],
  );

  const dismiss = useCallback(() => {
    const top = stackRef.current.filter(item => !item.suspended).at(-1);
    if (top) dismissById(top.id);
  }, [dismissById]);

  const value = useMemo(
    () => ({ present, dismiss, sync, remove }),
    [present, dismiss, sync, remove],
  );
  const runtime = (item: StackItem): ModalRuntime => ({
    open: item.open && !item.suspended,
    active: !item.suspended && stack.filter((entry) =>
      !entry.suspended && !closingRef.current.has(entry.id)).at(-1)?.id === item.id,
    closing: !item.suspended && closingRef.current.has(item.id),
    suspended: item.suspended,
    dismiss: () => dismissById(item.id),
    exitAfter: (duration) => exitAfter(item.id, duration),
  });
  const declarations = new Map(
    stack
      .filter((item) => item.declarative)
      .map((item) => [item.id, { target: targets.get(item.id) ?? null, runtime: runtime(item) }]),
  );


  return { value, declarations, stack, attach, runtime };
}
