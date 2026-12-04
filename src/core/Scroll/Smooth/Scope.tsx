'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Controller } from './types';

const Context = createContext<Controller | null>(null);

export function SmoothScope({ controller, children }: { controller: Controller; children: ReactNode }) {
  return <Context.Provider value={controller}>{children}</Context.Provider>;
}

export function useScopedSmoothScroll(): Controller {
  const controller = useContext(Context);
  if (!controller) throw new Error('frontend.scroll.smooth.use requires a Flex with a smooth scroll preset');
  return controller;
}
