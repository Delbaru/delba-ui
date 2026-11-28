'use client';

import type { ReactNode } from 'react';
import { asyncSourceState, type AsyncSource } from './State';
import { useAsyncPresence } from './Presence';
import type { AsyncPhase } from './Phase';
import styles from './Async.module.scss';

export interface AsyncOptions<T = unknown> {
    preset: 'default';
    from: AsyncSource<T>;
    loading?: ReactNode;
    empty?: ReactNode;
    error?: ReactNode | ((error: unknown, retry?: () => unknown) => ReactNode);
    timing?: { delay?: number; hide?: number };
}

export type AsyncSnapshot<T> = ReturnType<typeof asyncSourceState<T>> & {
    phase: AsyncPhase;
    retry?: () => unknown;
};

export interface AsyncContentOptions<T> {
    loading?: ReactNode;
    /** Keep the loading geometry during the reveal delay. */
    reserveLoadingSpace?: boolean;
    empty?: ReactNode;
    /** The caller owns error markup, language and retry presentation. */
    error?: ReactNode | ((state: AsyncSnapshot<T>) => ReactNode);
}

function useAsyncState<T>(from: AsyncSource<T>, timing: AsyncOptions['timing'], enabled: boolean) {
    const state = asyncSourceState(from);
    const phase = useAsyncPresence(state.pending, timing, enabled);
    return { ...state, phase, retry: from.refetch };
}

export function useAsync<T>(from: AsyncSource<T>, timing?: AsyncOptions['timing']) {
    return useAsyncState(from, timing, true);
}

/** Render an existing snapshot without creating another lifecycle or timer. */
export function renderAsyncContent<T>(
    state: AsyncSnapshot<T>,
    options: AsyncContentOptions<T>,
    children: ReactNode | ((data: T) => ReactNode),
) {
    const failure = state.hasError
        ? typeof options.error === 'function'
            ? options.error(state)
            : options.error ?? <span role="alert">Не удалось загрузить.</span>
        : null;

    // A completed failure wins over a pending flag or an unfinished skeleton exit.
    if (state.hasError && !state.keepCurrent) {
        return { children: failure, busy: false };
    }

    if (state.phase === 'waiting' && !state.keepCurrent && !options.reserveLoadingSpace) {
        return { children: null, busy: true };
    }

    if (state.phase !== 'idle' && !state.keepCurrent) {
        return {
            children: (
                <span
                    className={styles.loading}
                    data-async-loading="true"
                    data-phase={state.phase}
                    aria-busy="true"
                >
                    {options.loading ?? <span role="status">Загрузка…</span>}
                </span>
            ),
            busy: true,
        };
    }

    let content: ReactNode = null;
    if (state.empty && options.empty !== undefined) {
        content = options.empty;
    } else if (state.data !== undefined) {
        content = typeof children === 'function' ? children(state.data) : children;
    }

    return { children: <>{failure}{content}</>, busy: state.refreshing };
}

/** Preserve the host element; only its children reflect the source state. */
export function useAsyncContent(options: AsyncOptions | undefined, children: ReactNode) {
    const state = useAsyncState(options?.from ?? { data: true }, options?.timing, Boolean(options));
    if (!options) return { children, busy: undefined };
    return renderAsyncContent(state, {
        loading: options.loading,
        empty: options.empty,
        error: ({ error, retry }) => (
            <span role="alert">{typeof options.error === 'function'
                ? options.error(error, retry) : options.error ?? 'Не удалось загрузить.'}</span>
        ),
    }, children);
}
