/** A source is scoped by its data owner, not by the UI. currentData is authoritative when present. */
export type AsyncSource<T> = {
    status?: 'disabled' | 'loading' | 'ready' | 'denied' | 'missing' | 'expired' | 'error';
    ready?: boolean;
    data?: T;
    currentData?: T;
    isLoading?: boolean;
    isFetching?: boolean;
    loading?: boolean;
    refreshing?: boolean;
    /** Explicit empty result, including successful undefined data. */
    empty?: boolean;
    refetch?: () => unknown;
    retry?: () => unknown;
    error?: unknown;
};

export function isAsyncEmpty(data: unknown): boolean {
    if (Array.isArray(data)) return data.length === 0;
    if (data && typeof data === 'object' && 'items' in data && Array.isArray(data.items)) {
        return data.items.length === 0;
    }
    return data === null || data === undefined;
}

export function asyncSourceState<T>(from: AsyncSource<T>) {
    if (from.status !== undefined) {
        const ready = from.status === 'ready';
        const disabled = from.status === 'disabled';
        const error = disabled ? undefined : from.error;
        return { data: ready ? from.data : undefined, error,
            status: from.status, ready, disabled,
            hasError: error !== undefined && error !== null,
            pending: from.status === 'loading', keepCurrent: ready,
            empty: ready && (from.empty ?? isAsyncEmpty(from.data)),
            refreshing: ready && Boolean(from.refreshing), retry: from.retry };
    }
    const data = 'currentData' in from ? from.currentData : from.data;
    const hasError = from.error !== undefined && from.error !== null;
    const pending = data === undefined && Boolean((from.loading ?? from.isLoading) || (!hasError && from.empty !== true));
    const networkFailure = Boolean(from.error !== undefined && from.error !== null &&
        typeof from.error === 'object' && 'status' in from.error && from.error.status === 0);
    const keepCurrent = networkFailure && data !== undefined;
    return { data, error: from.error, hasError, pending, keepCurrent, empty: !pending && (from.empty ?? isAsyncEmpty(data)),
        refreshing: Boolean(from.refreshing ?? from.isFetching) && data !== undefined,
        ready: data !== undefined, disabled: false,
        status: hasError && !keepCurrent ? 'error' as const : pending ? 'loading' as const : 'ready' as const,
        retry: from.retry ?? from.refetch };
}

export type AsyncResources = Readonly<Record<string, AsyncSource<unknown>>>;
export type AsyncValues<S extends AsyncResources> = { [K in keyof S]: S[K] extends AsyncSource<infer T> ? T : never };
export type AsyncSelection<T> = { resource: AsyncSource<T>; resources?: never; from?: never }
    | { resources: AsyncResources; resource?: never; from?: never }
    | { from: AsyncSource<T>; resource?: never; resources?: never };

/** A required set is ready only as a whole. Empty child arrays do not empty the containing workspace. */
export function asyncResourcesState<S extends AsyncResources>(resources: S) {
    const entries = Object.entries(resources);
    if (entries.length > 32) throw new Error('Too many required async resources');
    const states = entries.map(([key, value]) => ({ key, state: asyncSourceState(value) }));
    const failed = states.find(({ state }) => state.hasError && !state.keepCurrent);
    const disabled = states.some(({ state }) => state.disabled);
    const ready = !failed && !disabled && states.every(({ state }) => state.ready);
    const warning = states.find(({ state }) => state.hasError);
    const error = disabled ? undefined : failed?.state.error ?? warning?.state.error;
    const status: ReturnType<typeof asyncSourceState>['status'] = disabled ? 'disabled' : failed?.state.status ?? (ready ? 'ready' : 'loading');
    return {
        data: ready ? Object.fromEntries(states.map(({ key, state }) => [key, state.data])) as AsyncValues<S> : undefined,
        status,
        ready, disabled, error, hasError: error !== undefined && error !== null,
        pending: !failed && !disabled && !ready, keepCurrent: ready,
        empty: false, refreshing: ready && states.some(({ state }) => state.refreshing),
        retry: disabled ? undefined : async () => {
            const errors: unknown[] = [];
            for (const { state } of states) {
                if (!state.disabled && (state.hasError || !state.ready) && state.retry) {
                    try { await state.retry(); } catch (error) { errors.push(error); }
                }
            }
            if (errors.length) throw new AggregateError(errors, 'Required resources could not be loaded');
        },
    };
}

export function asyncSelectionState<T>(selection: AsyncSelection<T>) {
    if (selection.resources !== undefined) return asyncResourcesState(selection.resources);
    const source = selection.resource ?? selection.from;
    if (!source) throw new Error('An async resource is required');
    return asyncSourceState(source);
}
