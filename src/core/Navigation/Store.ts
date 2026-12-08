import { beginFrontendSpan, type FrontendDebugCapture } from '../Performance/Observation';
import { decodeNavigationSearch, encodeNavigationSearch, navigationKeys, validateNavigationPatch, type Definition } from './Definition';

export type Source = 'set' | 'route' | 'revalidate' | 'restore';

export interface Transition<State extends object> {
    readonly from: Readonly<State>;
    readonly to: Readonly<State>;
    readonly patch: Readonly<Partial<State>>;
    readonly source: Source;
    readonly revision: number;
    /** Aborted on a newer intention, session replacement or unmount. */
    readonly signal: AbortSignal;
}

export type Outcome<State extends object> =
    | { readonly status: 'committed'; readonly state: Readonly<State>; readonly revision: number }
    | { readonly status: 'cancelled' | 'superseded'; readonly state: Readonly<State>; readonly revision: number }
    | { readonly status: 'error'; readonly state: Readonly<State>; readonly revision: number; readonly error: unknown };

export interface Route {
    /** Current query string, without any assumed pathname. The host owns routing. */
    readonly search: string;
    /** Optional echoed revision for hosts with asynchronous/out-of-order routing. */
    readonly revision?: number;
    /** Must schedule history atomically; a synchronous failure prevents state publication. */
    write(search: string, mode: 'push' | 'replace', revision: number): void;
}

export interface Storage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export interface Preferences<State extends object> {
    /** Only explicitly selected scalar fields are persisted, never the whole workspace. */
    readonly fields: readonly Extract<keyof State, string>[];
    /** Stable effective actor/role/view-as identity for persistence across runtime generations only. */
    readonly scope?: string;
    readonly storage?: Storage;
}

export interface HostOptions<State extends object> {
    readonly definition: Definition<State>;
    /** Stable window/workspace identity, independent from the selected room. */
    readonly scope: string;
    /** Effective identity/generation supplied by the product. Empty identity disables transitions. */
    readonly session: string;
    readonly initial?: Partial<State>;
    /** Product-owned target resolution, ACL projection and dependent-field resets. False defers the intent. */
    readonly policy?: (transition: Transition<State>) => Partial<State> | false | Promise<Partial<State> | false>;
    /** Existing draft/edit owner decides whether the resolved transition may commit. */
    readonly guard?: (transition: Transition<State>) => boolean | Promise<boolean>;
    readonly route?: Route;
    readonly preferences?: Preferences<State>;
    /** Observer only: failures do not undo an already accepted transition. */
    readonly onCommit?: (state: Readonly<State>, previous: Readonly<State>, transition: Transition<State>) => void;
    readonly onError?: (error: unknown) => void;
    /** Optional host-admitted trace parent. Never observes route/state values. */
    readonly debug?: FrontendDebugCapture;
}

export interface Instance<State extends object> {
    readonly scope: string;
    readonly session: string;
    readonly definition: Definition<State>;
    getSnapshot(): Readonly<State>;
    getServerSnapshot(): Readonly<State>;
    subscribe(listener: () => void): () => void;
    /** Resolve, guard, then atomically publish the accepted patch and URL. */
    set(patch: Partial<State>, options?: { readonly replace?: boolean }): Promise<Outcome<State>>;
    /** Resolve a deferred intent or re-authorize current state after directory/permission changes. */
    revalidate(): Promise<Outcome<State>>;
    /** Host-only lifecycle; consumers outside React use this explicit instance, never a global lookup. */
    update(options: HostOptions<State>): void;
    syncRoute(search: string, revision?: number): Promise<Outcome<State>>;
    restore(storage?: Storage): Promise<Outcome<State>>;
    activate(): void;
    dispose(): void;
}

const sameState = <State extends object>(a: Readonly<State>, b: Readonly<State>) =>
    Object.keys(a).every(key => Object.is(a[key as keyof State], b[key as keyof State]));

const aborted = Symbol('Navigation transition aborted');

/** Settles superseded intents even when a product guard dialog has not answered yet. */
function awaitNavigationStep<Value>(value: Value | Promise<Value>, signal: AbortSignal): Promise<Value | typeof aborted> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve(aborted);
            return;
        }
        const cancel = () => resolve(aborted);
        signal.addEventListener('abort', cancel, { once: true });
        Promise.resolve(value).then(
            result => {
                signal.removeEventListener('abort', cancel);
                resolve(result);
            },
            error => {
                signal.removeEventListener('abort', cancel);
                reject(error);
            },
        );
    });
}

/** A request-local/window-local store. Construction does not read storage or create global registrations. */
export function createNavigationInstance<State extends object>(initialOptions: HostOptions<State>): Instance<State> {
    const { definition, scope, session } = initialOptions;
    if (typeof scope !== 'string' || !scope || scope.length > 512) throw new Error('Navigation requires a bounded workspace scope.');
    if (typeof session !== 'string' || session.length > 2048) throw new Error('Navigation requires a bounded session identity.');
    validateNavigationPatch(definition, initialOptions.initial ?? {});
    let options = initialOptions;
    let state: Readonly<State> = Object.freeze({ ...definition.initial, ...initialOptions.initial });
    const serverState = state;
    const listeners = new Set<() => void>();
    let revision = 0;
    let policyRevision = 0;
    let committedRevision = 0;
    let activePromise: Promise<Outcome<State>> | undefined;
    let current: AbortController | undefined;
    let disposed = false;
    let deferred: Partial<State> | undefined;
    let acceptedSearch = initialOptions.route?.search ?? '';
    let rollbackEcho: { search: string; revision: number } | undefined;
    let preferenceStorage: Storage | undefined;
    const preferenceScope = initialOptions.preferences?.scope ?? session;
    if (typeof preferenceScope !== 'string' || preferenceScope.length > 2048) throw new Error('Navigation requires a bounded preference identity.');
    const preferenceKey = `delba.navigation:${encodeURIComponent(definition.id)}:${encodeURIComponent(scope)}:${encodeURIComponent(preferenceScope)}`;

    const notifyError = (error: unknown) => {
        try {
            options.onError?.(error);
        } catch {
            // Diagnostics cannot reverse an accepted transition or retain its promise.
        }
    };

    const savePreferences = (accepted: Readonly<State>) => {
        const preferences = options.preferences;
        if (!preferences || !preferenceStorage || !session) return;
        const selected: Partial<State> = {};
        for (const key of preferences.fields) {
            if (!Object.prototype.hasOwnProperty.call(definition.initial, key)) continue;
            Object.assign(selected, { [key]: accepted[key] });
        }
        const serialized = JSON.stringify(selected);
        if (serialized.length > 8192) return;
        try {
            preferenceStorage.setItem(preferenceKey, serialized);
        } catch {
            // Preferences are optional; quota/private mode cannot prevent navigation.
        }
    };

    async function transition(patch: Partial<State>, source: Source, replace: boolean): Promise<Outcome<State>> {
        const intentRevision = ++revision;
        current?.abort();
        const controller = new AbortController();
        current = controller;
        const from = state;
        const stale = () => disposed || controller.signal.aborted || intentRevision !== revision;
        const superseded = (): Outcome<State> => ({ status: 'superseded', state, revision: intentRevision });
        if (disposed || !session) return superseded();
        try {
            validateNavigationPatch(definition, patch);
            const intentPatch = Object.freeze({ ...patch });
            validateNavigationPatch(definition, intentPatch);
            const previousDeferred = deferred;
            const explicitUrlIntent = definition.url.some(key => Object.prototype.hasOwnProperty.call(intentPatch, key));
            const canRetainDeferred = source === 'set' && previousDeferred !== undefined && !explicitUrlIntent &&
                Object.keys(intentPatch).every(key => !Object.prototype.hasOwnProperty.call(previousDeferred, key));
            let to: Readonly<State> = Object.freeze({ ...from, ...intentPatch });
            let attempted: Transition<State> = { from, to, patch: intentPatch, source, revision: intentRevision, signal: controller.signal };
            let approvedTarget: Readonly<State> | undefined;
            for (;;) {
                const resolvedAt = policyRevision;
                to = Object.freeze({ ...from, ...intentPatch });
                attempted = { ...attempted, to };
                const resolved = options.policy ? await awaitNavigationStep(options.policy(attempted), controller.signal) : {};
                if (resolved === aborted || stale()) return superseded();
                if (resolvedAt !== policyRevision) continue;
                if (resolved === false) {
                    deferred = canRetainDeferred ? Object.freeze({ ...previousDeferred, ...intentPatch }) : intentPatch;
                    return { status: 'cancelled', state, revision: intentRevision };
                }
                validateNavigationPatch(definition, resolved);
                to = Object.freeze({ ...to, ...resolved });
                validateNavigationPatch(definition, to);
                attempted = { ...attempted, to };
                const alreadyApproved = approvedTarget !== undefined && sameState(approvedTarget, to);
                const allowed = !alreadyApproved && options.guard
                    ? await awaitNavigationStep(options.guard(attempted), controller.signal)
                    : true;
                if (allowed === aborted || stale()) return superseded();
                if (!allowed) {
                    // An explicit guard rejection cancels this deferred target.
                    // An unrelated local action must retain the earlier intent.
                    if (!canRetainDeferred) deferred = undefined;
                    return { status: 'cancelled', state, revision: intentRevision };
                }
                approvedTarget = to;
                // A background directory refresh retains the user target and guard promise,
                // then re-authorizes against fresh product data before publishing anything.
                if (resolvedAt !== policyRevision) continue;
                break;
            }

            const route = options.route;
            const changedUrl = definition.url.some(key => !Object.is(from[key], to[key]));
            const changesRoute = source !== 'set' || explicitUrlIntent || changedUrl;
            const search = changesRoute ? encodeNavigationSearch(definition, to, route?.search ?? acceptedSearch) : acceptedSearch;
            if (changesRoute && route && search !== route.search) route.write(search, replace ? 'replace' : 'push', intentRevision);
            // Route.write is synchronous. Nothing can interleave between its acceptance and publication.
            if (stale()) return superseded();
            if (changesRoute) {
                if (search !== acceptedSearch) rollbackEcho = undefined;
                acceptedSearch = search;
            }
            committedRevision = intentRevision;
            const retainsTarget = canRetainDeferred && previousDeferred !== undefined && !changedUrl && Object.keys(previousDeferred).every(
                key => Object.is(from[key as keyof State], to[key as keyof State]),
            );
            deferred = retainsTarget ? previousDeferred : undefined;
            const accepted = to;
            if (!sameState(state, to)) {
                state = accepted;
                for (const listener of [...listeners]) {
                    try {
                        listener();
                    } catch (error) {
                        notifyError(error);
                    }
                }
            }
            if (!stale()) {
                // An offline local toggle must not replace a pending compact-room preference with defaults.
                if (!retainsTarget) savePreferences(accepted);
                try {
                    options.onCommit?.(accepted, from, attempted);
                } catch (error) {
                    notifyError(error);
                }
            }
            return { status: 'committed', state: accepted, revision: intentRevision };
        } catch (error) {
            if (stale()) return superseded();
            notifyError(error);
            return { status: 'error', state, revision: intentRevision, error };
        }
    }

    function run(patch: Partial<State>, source: Source, replace: boolean) {
        const expectedRevision = revision + 1;
        const finish = options.debug ? beginFrontendSpan(options.debug, 'navigation.' + source) : undefined;
        const promise = transition(patch, source, replace);
        // A subscriber may synchronously request a newer transition during publication.
        if (revision === expectedRevision) activePromise = promise;
        void promise.then(outcome => {
            if (activePromise === promise) activePromise = undefined;
            finish?.({ outcome: outcome.status === 'committed' ? 'completed' : outcome.status === 'error' ? 'failed' : 'cancelled' });
        }, () => { finish?.({ outcome: 'failed' }); });
        return promise;
    }

    const instance: Instance<State> = {
        definition,
        scope,
        session,
        getSnapshot: () => state,
        getServerSnapshot: () => serverState,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        set(patch, settings) {
            return run(patch, 'set', settings?.replace ?? false);
        },
        revalidate() {
            policyRevision++;
            return activePromise ?? run(deferred ?? {}, 'revalidate', true);
        },
        update(nextOptions) {
            if (nextOptions.scope !== scope || nextOptions.session !== session || nextOptions.definition !== definition || (nextOptions.preferences?.scope ?? session) !== preferenceScope) {
                throw new Error('Navigation scope/session/definition changes require a new instance.');
            }
            options = nextOptions;
        },
        async syncRoute(search, echoedRevision) {
            if (disposed || !session) return { status: 'superseded', state, revision };
            // Some hosts echo only the query string. Consume one exact rollback write.
            if (rollbackEcho?.search === search &&
                (echoedRevision === undefined || echoedRevision === rollbackEcho.revision)) {
                rollbackEcho = undefined;
                return { status: 'superseded', state, revision };
            }
            if (echoedRevision !== undefined && echoedRevision < revision) {
                return { status: 'superseded', state, revision };
            }
            rollbackEcho = undefined;
            // Even the already accepted URL is a new intent, fencing a pending route and rechecking policy.
            const outcome = await run(decodeNavigationSearch(definition, search), 'route', true);
            if ((outcome.status === 'cancelled' || outcome.status === 'error') && outcome.revision === revision && !disposed) {
                // Rejected external Back/Forward restores the accepted URL without scheduling another intent.
                const route = options.route;
                if (committedRevision > 0 && route && route.search !== acceptedSearch) {
                    const echo = { search: acceptedSearch, revision };
                    rollbackEcho = echo;
                    try {
                        route.write(echo.search, 'replace', echo.revision);
                    } catch (error) {
                        if (rollbackEcho === echo) rollbackEcho = undefined;
                        notifyError(error);
                    }
                }
            }
            return outcome;
        },
        restore(storage) {
            const preferences = options.preferences;
            preferenceStorage = preferences?.storage ?? storage;
            const selected: Partial<State> = {};
            try {
                const serialized = session && preferences && preferenceStorage ? preferenceStorage.getItem(preferenceKey) : null;
                if (serialized && serialized.length <= 8192) {
                    const parsed: unknown = JSON.parse(serialized);
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                        for (const key of preferences?.fields ?? []) {
                            if (!Object.prototype.hasOwnProperty.call(parsed, key)) continue;
                            const candidate = { [key]: (parsed as Partial<State>)[key] } as Partial<State>;
                            try {
                                validateNavigationPatch(definition, candidate);
                                Object.assign(selected, candidate);
                            } catch {
                                // Ignore corrupt persisted fields without discarding valid preferences.
                            }
                        }
                    }
                }
            } catch {
                // Storage and JSON errors do not disable initial product policy resolution.
            }
            // An explicit URL always wins over optional persisted fields.
            const url = options.route ? decodeNavigationSearch(definition, options.route.search) : {};
            return run({ ...selected, ...initialOptions.initial, ...url }, 'restore', true);
        },
        activate() {
            // React StrictMode may replay the effect setup after its cleanup.
            disposed = false;
        },
        dispose() {
            disposed = true;
            revision++;
            current?.abort();
            deferred = undefined;
            rollbackEcho = undefined;
            listeners.clear();
            preferenceStorage = undefined;
        },
    };
    // Validate the persisted field whitelist before any optional browser access.
    for (const key of initialOptions.preferences?.fields ?? []) {
        if (!navigationKeys(definition).includes(key)) throw new Error(`Unknown Navigation preference field: ${key}`);
    }
    return instance;
}
