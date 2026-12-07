'use client';

import { useLayoutEffect, useState } from 'react';
import { query } from '../base/breakpoints';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { completeAsyncPhase, syncAsyncPhase, type Phase } from './Phase';

export function useAsyncPresence(pending: boolean, timing: { delay?: number; hide?: number } = {}, enabled = true) {
    const reduced = useMediaQuery(query.reducedMotion, enabled);
    const [phase, setPhase] = useState<Phase>(pending ? 'waiting' : 'idle');
    const synchronized = enabled ? syncAsyncPhase(phase, pending, reduced) : 'idle';
    const next = synchronized === 'waiting' && timing.delay === 0 ? 'visible' : synchronized;
    if (next !== phase) setPhase(next);
    const duration = next === 'waiting' ? timing.delay ?? 0 : timing.hide ?? 0;
    useLayoutEffect(() => {
        if (!enabled || (next !== 'waiting' && next !== 'leaving')) return;
        const timer = setTimeout(() => setPhase(current => current === next ? completeAsyncPhase(current) : current), duration);
        return () => clearTimeout(timer);
    }, [next, duration, enabled]);
    return next;
}
