'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { reconcileDraftValue, sameDraftValue, snapshotDraftValue, type DraftEqualityOptions } from './DraftValue';

export interface DraftOptions<T> extends DraftEqualityOptions {
    baseline?: T | null;
    /** Product equivalence, for example rich text or a decimal input. */
    normalize?: (value: T) => unknown;
}

/** Draft lifecycle for commands whose transaction and submission belong to the consumer.
 * Containers are snapshotted; opaque values such as File retain their identity.
 */
export function useDraft<T>(initial: T, options: DraftOptions<T> = {}) {
    const [value, publishValue] = useState(() => snapshotDraftValue(initial));
    const [baseline, publishBaseline] = useState<T | null>(() =>
        options.baseline == null ? null : snapshotDraftValue(options.baseline));
    const current = useRef(value);
    const confirmed = useRef(baseline);
    const normalize = options.normalize;
    const undefinedProperties = options.undefinedProperties;
    const equal = useCallback((left: T, right: T) => sameDraftValue(
        normalize ? normalize(left) : left,
        normalize ? normalize(right) : right,
        { undefinedProperties },
    ), [normalize, undefinedProperties]);
    const dirty = useMemo(() => baseline !== null && !equal(value, baseline), [value, baseline, equal]);

    const setValue = useCallback((next: T | ((previous: T) => T)) => {
        const resolved = typeof next === 'function'
            ? (next as (previous: T) => T)(current.current)
            : next;
        current.current = snapshotDraftValue(resolved);
        publishValue(current.current);
    }, []);
    const snapshot = useCallback(() => snapshotDraftValue(current.current), []);
    const baselineSnapshot = useCallback(() =>
        confirmed.current === null ? null : snapshotDraftValue(confirmed.current), []);
    const reset = useCallback((next: T) => {
        current.current = snapshotDraftValue(next);
        confirmed.current = snapshotDraftValue(next);
        publishValue(current.current);
        publishBaseline(confirmed.current);
    }, []);
    const receive = useCallback((next: T) => {
        const previous = confirmed.current;
        current.current = previous === null
            ? snapshotDraftValue(next)
            : reconcileDraftValue(current.current, previous, next);
        confirmed.current = snapshotDraftValue(next);
        publishValue(current.current);
        publishBaseline(confirmed.current);
    }, []);
    const commit = useCallback((submitted: T, saved: T = submitted) => {
        current.current = reconcileDraftValue(current.current, submitted, saved);
        confirmed.current = snapshotDraftValue(saved);
        publishValue(current.current);
        publishBaseline(confirmed.current);
        return { hasNewChanges: !equal(current.current, confirmed.current) };
    }, [equal]);
    return { value, setValue, baseline, dirty, reset, receive, commit, snapshot, baselineSnapshot };
}
