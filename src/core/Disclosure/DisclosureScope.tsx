'use client';

import { createContext, type ReactNode } from 'react';
import { type ComponentStateValue, mergeComponentStates, normalizeComponentState } from '../component-state';
import type { Definition, Heading, Props, CollapseOptions } from './Disclosure.types';

export const ROOT = 'data-ui-disclosure';

export interface Controller {
  readonly definition: Definition;
  readonly headingAs: Heading;
  readonly indicator: ReactNode;
  readonly collapse?: CollapseOptions;
  register(node: HTMLElement): () => void;
  isOpen(value: string): boolean;
  isLocked(value: string): boolean;
  toggle(value: string, trigger: HTMLElement): void;
  reveal(value: string): void;
}

export const DisclosureContext = createContext<Controller | null>(null);

export function DisclosureScope({ disclosure, children }: { disclosure: Controller; children: ReactNode }) {
  return <DisclosureContext.Provider value={disclosure}>{children}</DisclosureContext.Provider>;
}

export function surfaceFrontend(frontend: Props['frontend']) {
  if (!frontend) return undefined;
  return { ...frontend, collapse: undefined, disclosure: undefined };
}

export function disclosureState(open: boolean, authored: ComponentStateValue) {
  const states = normalizeComponentState(authored)?.split(' ').filter(state => state !== 'open');
  return mergeComponentStates(open ? 'open' : undefined, states);
}
