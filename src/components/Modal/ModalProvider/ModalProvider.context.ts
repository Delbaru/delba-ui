'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { PresentModalOptions } from './ModalProvider.types';

type ModalContextValue = {
  present: (node: ReactNode, options?: PresentModalOptions) => () => void;
  dismiss: () => void;
};

type ModalRegistryValue = ModalContextValue & {
  sync: (id: string, open: boolean, requestClose: () => void, suspended?: boolean) => void;
  remove: (id: string) => void;
};

export const ModalContext = createContext<ModalRegistryValue | null>(null);

export type ModalRuntime = {
  open: boolean;
  active: boolean;
  closing: boolean;
  suspended: boolean;
  dismiss: () => void;
  exitAfter: (duration: number) => void;
};
export const ModalRuntimeContext = createContext<ModalRuntime | null>(null);
export const ModalDeclarationsContext = createContext<
  ReadonlyMap<string, { target: HTMLElement | null; runtime: ModalRuntime }>
>(new Map());

export function useModal(): ModalContextValue {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used within ModalProvider');
  return ctx;
}

export function useModalAction(): { dismiss: () => void } {
  const ctx = useContext(ModalRuntimeContext);
  if (!ctx) throw new Error('useModalAction must be used within modal content');
  return { dismiss: ctx.dismiss };
}

export function useModalRuntime(): ModalRuntime {
  const ctx = useContext(ModalRuntimeContext);
  if (!ctx) throw new Error('Modal must be rendered within presented modal content');
  return ctx;
}

export function useModalRegistry(): ModalRegistryValue {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('Modal must be used within ModalProvider');
  return ctx;
}
