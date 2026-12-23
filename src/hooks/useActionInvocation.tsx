'use client';

import { useCallback, useContext, useInsertionEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createActionAdmission } from './ActionAdmission';
import { type Options, type Controller, reportFailure, classifyFailure, isThenable } from './action-invocation.model';
import { useSurfaceAdmission } from '../core/Surface/Admission';
import { type Result, InvocationContext, noPending } from './ActionInvocationProvider';
export type { Command, Options, Controller, Binding } from './action-invocation.model';
export { type Result, type FailureContext, type FailureHandler, type CancellationPredicate, ActionInvocationProvider } from './ActionInvocationProvider';

/** One hook instance can be invoked from both keyboard and pointer triggers. */
export function useActionInvocation<A extends readonly unknown[] = []>({
  action, onSettled, actionName, errorDisplay, identity, admissionKey, onSuccess, onCancel, concurrency = 'single',
}: Options<A>): Controller<A> {
  const surfaceAdmission = useSurfaceAdmission();
  const surface = useRef(surfaceAdmission);
  useInsertionEffect(() => { surface.current = surfaceAdmission; }, [surfaceAdmission]);
  const services = useContext(InvocationContext);
  // Standalone hooks are isolated; explicit sharing belongs to one provider instance.
  // Unkeyed invocations need only their local ticket. Native callbacks and
  // inactive components never allocate a redundant admission registry.
  const localAdmission = useRef<ReturnType<typeof createActionAdmission> | null>(null);
  if (!services && admissionKey !== undefined && !localAdmission.current)
    localAdmission.current = createActionAdmission();
  const admission = services?.admission ?? localAdmission.current;
  const onSettledRef = useRef(onSettled);
  const committed = useRef({ action, onSuccess, onCancel, actionName, errorDisplay, services, admissionKey, concurrency });
  const cancellation = useRef<(() => boolean) | null>(null);
  const mounted = useRef(false);
  const currentScope = useRef(services?.scopeKey);
  const currentProvider = useRef(services?.alive);
  const currentIdentity = useRef(identity);
  const currentAdmissionKey = useRef(admissionKey);
  const generation = useRef(0);
  const deliveryGeneration = useRef(0);
  const sequence = useRef(0);
  const activeTicket = useRef<number | null>(null);
  const activeTickets = useRef(new Set<number>());
  const [pending, setPending] = useState(false);

  const sharedKey = admissionKey === undefined ? undefined : JSON.stringify([services?.scopeKey, identity, admissionKey]);
  const subscribe = useCallback(
    (listener: () => void) => sharedKey === undefined ? () => {} : admission!.subscribeKey(sharedKey, listener),
    [admission, sharedKey],
  );
  const sharedPending = useSyncExternalStore(subscribe,
    () => sharedKey !== undefined && admission!.pending(sharedKey), noPending);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    onSettledRef.current = onSettled;
    committed.current = { action, onSuccess, onCancel, actionName, errorDisplay, services, admissionKey, concurrency };
    if (currentAdmissionKey.current !== admissionKey) {
      currentAdmissionKey.current = admissionKey;
      // Preserve the ticket through a form's room change, but never deliver its
      // local UI callbacks into another resource (even after changing back).
      deliveryGeneration.current++;
    }
    if (
        currentScope.current === services?.scopeKey &&
        currentIdentity.current === identity &&
        currentProvider.current === services?.alive
    ) return;
    currentScope.current = services?.scopeKey;
    currentProvider.current = services?.alive;
    currentIdentity.current = identity;
    // Only a committed identity change releases local ownership, not StrictMode effect replay.
    generation.current++;
    activeTicket.current = null;
    activeTickets.current.clear();
    cancellation.current = null;
    setPending(false);
  }, [services, identity, onSettled, action, onSuccess, onCancel, actionName, errorDisplay, admissionKey, concurrency]);

  const invoke = (...args: A): Promise<Result> | undefined => {
    const invocation = committed.current;
    if (
        !mounted.current || !surface.current.isActive() ||
        !invocation.action ||
        invocation.admissionKey !== admissionKey ||
        (invocation.concurrency === 'single' && activeTickets.current.size > 0) ||
        currentScope.current !== services?.scopeKey ||
        currentIdentity.current !== identity ||
        currentProvider.current !== services?.alive
    ) return undefined;
    if (
        services &&
        (!services.alive.current ||
        services.currentScope.current !== services.scopeKey)
    ) return undefined;
    const release = sharedKey === undefined ? undefined : admission!.acquire(sharedKey);
    if (
        sharedKey !== undefined &&
        !release
    ) return undefined;

    // Acquire before calling user code: even synchronous recursion cannot reenter.
    const ticket = ++sequence.current;
    activeTicket.current = ticket;
    activeTickets.current.add(ticket);
    const startedScope = currentScope.current;
    const startedIdentity = currentIdentity.current;
    const startedGeneration = generation.current;
    const startedDelivery = deliveryGeneration.current;
    const startedEpoch = invocation.services?.epoch.current;
    const currentSession = () => !invocation.services || (invocation.services.alive.current && invocation.services.epoch.current === startedEpoch && invocation.services.currentScope.current === startedScope);
    cancellation.current = invocation.onCancel ? () => {
      if (
          activeTicket.current !== ticket ||
          startedDelivery !== deliveryGeneration.current ||
          !currentSession()
      ) return false;
      cancellation.current = null;
      try { invocation.onCancel?.(); return true; }
      catch (error) { console.error('UI action cancellation failed', error); return false; }
    } : null;
    const report = (error: unknown) => {
      if (
          startedGeneration !== generation.current ||
          startedIdentity !== currentIdentity.current ||
          startedDelivery !== deliveryGeneration.current
      ) return;
      if (!currentSession()) return;
      if (mounted.current && invocation.errorDisplay === 'inline') return;
      reportFailure(error, invocation.actionName, services?.failureRef.current);
    };
    const classify = (error: unknown): Result => {
      const predicate = currentSession() &&
          startedGeneration === generation.current &&
          startedDelivery === deliveryGeneration.current
        ? services?.cancelledRef.current : undefined;
      return classifyFailure(error, predicate);
    };
    const settle = (result: Result): Result => {
      // Provider delivery intentionally survives child unmount, but NOT a session change.
      if (result.status === 'failed') report(result.error);
      if (
          mounted.current &&
          activeTickets.current.has(ticket) &&
          startedGeneration === generation.current &&
          startedDelivery === deliveryGeneration.current &&
          currentSession() &&
          currentScope.current === startedScope &&
          currentIdentity.current === startedIdentity
      ) {
        if (result.status === 'success') {
          try { invocation.onSuccess?.(); }
          catch (error) { console.error('UI action success callback failed', error); }
        }
        try { onSettledRef.current?.(result); }
        catch (settlementError) { console.error('UI action settlement callback failed', settlementError); }
      }
      const owned = activeTickets.current.delete(ticket);
      if (activeTicket.current === ticket) {
        activeTicket.current = null;
        cancellation.current = null;
      }
      if (owned && mounted.current && activeTickets.current.size === 0) setPending(false);
      release?.();
      return result;
    };

    let result: unknown;
    try {
      result = invocation.action(...args);
      if (!isThenable(result)) return Promise.resolve(settle({ status: 'success' }));
    } catch (error) {
      return Promise.resolve(settle(classify(error)));
    }

    setPending(true);
    return Promise.resolve(result).then(
      () => settle({ status: 'success' }),
      (error: unknown) => settle(classify(error)),
    );
  };

  const cancel = () => {
    if (
        !mounted.current ||
        currentProvider.current !== services?.alive ||
        currentScope.current !== services?.scopeKey ||
        currentIdentity.current !== identity ||
        currentAdmissionKey.current !== admissionKey
    ) return false;
    return cancellation.current?.() ?? false;
  };
  return { pending: pending || sharedPending, invoke, cancel };
}
