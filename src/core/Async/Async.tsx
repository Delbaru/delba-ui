'use client';

import type { ReactNode } from 'react';
import { asyncSourceState, asyncSelectionState, type Source, type Selection, type Resources, type Values } from './State';
import { useSurfaceActive } from '../Surface';
import { useAsyncPresence } from './Presence';
import type { Phase } from './Phase';
import styles from './Async.module.scss';

export type Options<T = unknown> = Selection<T> & {
    preset: 'default';
    loading?: ReactNode;
    empty?: ReactNode;
    error?: ReactNode | ((error: unknown, retry?: () => unknown, status?: Snapshot<T>['status']) => ReactNode);
    timing?: { delay?: number; hide?: number };
};

export type Snapshot<T> = ReturnType<typeof asyncSourceState<T>> & {
    phase: Phase;
    retry?: () => unknown;
};

export interface ContentOptions<T> {
    loading?: ReactNode;
    /** Keep the loading geometry during the reveal delay. */
    reserveLoadingSpace?: boolean;
    /** A layout skeleton may occupy the remaining flex space. */
    fillLoading?: boolean;
    empty?: ReactNode;
    /** The caller owns error markup, language and retry presentation. */
    error?: ReactNode | ((state: Snapshot<T>) => ReactNode);
}

function terminalMessage(status: Snapshot<unknown>['status']): string {
    switch (status) {
        case 'denied': return 'Нет доступа.';
        case 'missing': return 'Не найдено.';
        case 'expired': return 'Доступ истёк.';
        default: return 'Не удалось загрузить.';
    }
}

function useAsyncState<T>(input: Source<T> | Selection<T>, timing: Options['timing'], enabled: boolean) {
    const active = useSurfaceActive(enabled);
    const state = 'resource' in input || 'resources' in input
        ? asyncSelectionState(input as Selection<T>) : asyncSourceState(input as Source<T>);
    const phase = useAsyncPresence(state.pending, timing, enabled && active);
    return { ...state, phase };
}

export function useAsync<S extends Resources>(input: { resources: S; resource?: never }, timing?: Options['timing']): Snapshot<Values<S>>;
export function useAsync<T>(input: { resource: Source<T>; resources?: never }, timing?: Options['timing']): Snapshot<T>;
export function useAsync<T>(input: Selection<T>, timing?: Options['timing']): Snapshot<T>;
export function useAsync(input: Selection<unknown>, timing?: Options['timing']): Snapshot<unknown> {
    return useAsyncState(input, timing, true);
}

/** Render an existing snapshot without creating another lifecycle or timer. */
export function renderAsyncContent<T>(
    state: Snapshot<T>,
    options: ContentOptions<T>,
    children: ReactNode | ((data: T) => ReactNode),
) {
    if (state.disabled) return { children: options.empty ?? null, busy: false };
    const failure = state.hasError
        ? typeof options.error === 'function'
            ? options.error(state)
            : options.error ?? <span role="alert">{terminalMessage(state.status)}</span>
        : null;

    // A completed failure wins over a pending flag or an unfinished skeleton exit.
    if (state.hasError && !state.keepCurrent) {
        return { children: failure, busy: false };
    }

    if (state.pending && state.phase === 'waiting' && !state.keepCurrent && !options.reserveLoadingSpace) {
        return { children: null, busy: true };
    }

    // Presence is visual only: completed reads must never wait for the exit timer.
    if (state.pending && state.phase !== 'idle' && !state.keepCurrent) {
        const Loading = options.fillLoading ? 'div' : 'span';
        return {
            children: (
                <Loading
                    className={styles.loading}
                    data-fill={options.fillLoading || undefined}
                    data-async-loading="true"
                    data-phase={state.phase}
                    aria-busy="true"
                >
                    {options.loading ?? <span role="status">Загрузка…</span>}
                </Loading>
            ),
            busy: true,
        };
    }

    let content: ReactNode = null;
    if (state.empty && options.empty !== undefined) {
        content = options.empty;
    } else if (state.ready) {
        content = typeof children === 'function' ? children(state.data as T) : children;
    }

    // Full-height surfaces own one stable layout frame. The visual reveal
    // starts with current data already rendered; it cannot delay interaction.
    if (options.fillLoading && state.ready) {
        return {
            children: (
                <div
                    className={styles.content}
                    data-reveal={state.phase === 'leaving' && !state.hasError || undefined}
                >
                    {failure}{content}
                </div>
            ),
            busy: state.refreshing,
        };
    }
    return { children: <>{failure}{content}</>, busy: state.refreshing };
}

/** Preserve the host element; only its children reflect the source state. */
export function useAsyncContent(options: Options | undefined, children: ReactNode) {
    const state = useAsyncState(options ?? { data: true }, options?.timing, Boolean(options));
    if (!options) return { children, busy: undefined };
    return renderAsyncContent(state, {
        loading: options.loading,
        empty: options.empty,
        error: ({ error, retry, status }) => (
            <span role="alert">{typeof options.error === 'function'
                ? options.error(error, retry, status) : options.error ?? terminalMessage(status)}</span>
        ),
    }, children);
}
