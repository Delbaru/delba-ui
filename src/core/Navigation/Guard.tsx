'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type NavigationAttempt = (proceed: () => void) => void;
type AttemptBox = { current: NavigationAttempt };
const Context = createContext<{
    register(box: AttemptBox): () => void;
    attempt: NavigationAttempt;
} | null>(null);
const proceedImmediately: NavigationAttempt = proceed => proceed();

/** Host boundary for guards belonging to its mounted editors. No global registry or DOM. */
export function NavigationGuardScope({ children }: { children: ReactNode }) {
    const guards = useRef(new Set<AttemptBox>());
    const register = useCallback((box: AttemptBox) => {
        guards.current.add(box);
        return () => { guards.current.delete(box); };
    }, []);
    const attempt = useCallback<NavigationAttempt>(proceed => {
        const next = [...guards.current].reduceRight<() => void>(
            (continueAttempt, box) => () => box.current(continueAttempt), proceed,
        );
        next();
    }, []);
    const value = useMemo(() => ({ register, attempt }), [register, attempt]);
    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useNavigationAttempt(): NavigationAttempt {
    return useContext(Context)?.attempt ?? proceedImmediately;
}

/** Frontend owns intent and unload lifecycle; product code renders confirmation text. */
export function useNavigationGuard(dirty: boolean) {
    const [pending, setPending] = useState<(() => void) | null>(null);
    const context = useContext(Context);
    const attempt = useCallback<NavigationAttempt>(proceed => {
        if (!dirty) {
            proceed();
            return;
        }
        setPending(() => proceed);
    }, [dirty]);
    const box = useRef(attempt);
    useEffect(() => { box.current = attempt; });
    useEffect(() => context?.register(box), [context]);
    useEffect(() => {
        if (!dirty) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty]);
    const cancel = useCallback(() => setPending(null), []);
    const confirm = useCallback(() => {
        setPending(null);
        pending?.();
    }, [pending]);
    return { attempt, asking: pending !== null, cancel, confirm };
}
