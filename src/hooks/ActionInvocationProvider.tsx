'use client';

import { createContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createActionAdmission } from './ActionAdmission';

/** A result is never implicitly treated as an exception by the controller. */
export type Result =
  | { status: 'success' }
  | { status: 'cancelled'; reason: unknown }
  | { status: 'failed'; error: unknown };

export interface FailureContext { actionName?: string }
export type FailureHandler = (error: unknown, context: FailureContext) => void;
export type CancellationPredicate = (error: unknown) => boolean;

interface ActionInvocationServices {
  admission: ReturnType<typeof createActionAdmission>;
  failureRef: { current: FailureHandler | undefined };
  cancelledRef: { current: CancellationPredicate | undefined };
  scopeKey?: string | number;
  alive: { current: boolean };
  currentScope: { current: string | number | undefined };
  epoch: { current: number };
}

export const InvocationContext = createContext<ActionInvocationServices | null>(null);
export const noPending = () => false;

/** A client session boundary owns errors; the kit never imports a CRM service. */
export function ActionInvocationProvider({
  children, onFailure, isCancelled, scopeKey,
}: {
  children: ReactNode;
  onFailure?: FailureHandler;
  isCancelled?: CancellationPredicate;
  /** Change on logout/account change to suppress stale cross-session delivery. */
  scopeKey?: string | number;
}) {
  const alive = useRef(false);
  const failureRef = useRef(onFailure);
  const cancelledRef = useRef(isCancelled);
  const currentScope = useRef(scopeKey);
  const epoch = useRef(0);
  const [admission] = useState(createActionAdmission);
  useLayoutEffect(() => {
    failureRef.current = onFailure;
    cancelledRef.current = isCancelled;
    if (currentScope.current !== scopeKey) epoch.current++;
    currentScope.current = scopeKey;
  }, [onFailure, isCancelled, scopeKey]);
  useLayoutEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  return (
    <InvocationContext.Provider value={{
          admission,
          failureRef,
          cancelledRef,
          scopeKey,
          alive,
          currentScope,
          epoch,
        }}>
      {children}
    </InvocationContext.Provider>
  );
}
