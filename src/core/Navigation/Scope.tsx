'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createNavigationInstance, type NavigationInstance, type WorkspaceNavigationOptions } from './Store';
import type { NavigationValue } from './Definition';

interface ScopeNode {
    readonly id: string;
    readonly instance: NavigationInstance<object>;
    readonly parent: ScopeNode | null;
}

const NavigationContext = createContext<ScopeNode | null>(null);

export interface NavigationScopeProps<State extends object> extends WorkspaceNavigationOptions<State> {
    readonly children?: ReactNode;
    /** Reconcile a deferred target or revoked access when product-owned directory data changes. */
    readonly revision?: unknown;
}

/** One real host owns one instance. The provider adds no DOM and React portals retain its scope.
 * Session/window changes synchronously expose a new initial snapshot, invalidating old commands.
 */
export function NavigationScope<State extends object>(props: NavigationScopeProps<State>) {
    const parent = useContext(NavigationContext);
    const instance = useMemo(
        () => createNavigationInstance(props),
        [props.definition, props.scope, props.session, props.preferences?.scope],
    );
    const node = useMemo<ScopeNode>(() => ({
        id: props.definition.id,
        instance: instance as unknown as NavigationInstance<object>,
        parent,
    }), [instance, parent, props.definition.id]);
    const synchronized = useRef<{
        instance: NavigationInstance<State>;
        search: string | undefined;
        routeRevision: number | undefined;
        revision: unknown;
    } | undefined>(undefined);

    useLayoutEffect(() => {
        instance.activate();
        return () => {
            instance.dispose();
            synchronized.current = undefined;
        };
    }, [instance]);

    useLayoutEffect(() => {
        instance.update(props);
    });

    // Route policies may call services activated by ancestor layout effects.
    useEffect(() => {
        const previous = synchronized.current;
        const next = {
            instance,
            search: props.route?.search,
            routeRevision: props.route?.revision,
            revision: props.revision,
        };
        synchronized.current = next;
        if (previous?.instance !== instance) {
            if (props.preferences) {
                let storage;
                try {
                    storage = typeof window === 'undefined' ? undefined : window.localStorage;
                } catch {
                    // Preferences remain optional when even accessing localStorage throws.
                }
                void instance.restore(storage);
            } else if (props.route) {
                void instance.syncRoute(props.route.search, props.route.revision);
            } else {
                void instance.revalidate();
            }
        } else if (props.route && (previous.search !== next.search || previous.routeRevision !== next.routeRevision)) {
            const result = instance.syncRoute(props.route.search, props.route.revision);
            if (previous.revision !== next.revision) {
                // A rollback echo can arrive alongside a newer policy revision.
                void result.then(outcome => {
                    if (outcome.status === 'superseded' && synchronized.current === next) void instance.revalidate();
                });
            }
        } else if (previous.revision !== props.revision) {
            void instance.revalidate();
        }
    }, [instance, props.route?.search, props.route?.revision, props.revision]);

    return (
        <NavigationContext.Provider value={node}>{props.children}</NavigationContext.Provider>
    );
}

/** Nearest matching workspace, not the first instance in a process-global registry. */
export function useNavigationInstance<State extends object>(id: string): NavigationInstance<State> {
    let node = useContext(NavigationContext);
    while (node && node.id !== id) node = node.parent;
    if (!node) throw new Error(`Navigation scope is missing for "${id}". Mount its workspace host first.`);
    return node.instance as unknown as NavigationInstance<State>;
}

export type NavigationController<State extends object> = Readonly<State> & {
    readonly set: NavigationInstance<State>['set'];
    /** Explicit address for commands crossing the component scope boundary. */
    readonly instance: NavigationInstance<State>;
};

export function useWorkspaceNavigation<State extends object>(id: string): NavigationController<State> {
    const instance = useNavigationInstance<State>(id);
    const state = useSyncExternalStore(instance.subscribe, instance.getSnapshot, instance.getServerSnapshot);
    return useMemo(() => ({ ...state, set: instance.set, instance }), [instance, state]);
}

/** A leaf reads only its scalar projection; commands still belong to the same
 * nearest navigation instance. No duplicate state or subscription to the full
 * controller is necessary. A scalar snapshot is stable across unrelated commits. */
export function useWorkspaceNavigationSelection<State extends object, Selected extends NavigationValue | undefined>(
    id: string, select: (state: Readonly<State>) => Selected,
) {
    const instance = useNavigationInstance<State>(id);
    const value = useSyncExternalStore(
        instance.subscribe,
        () => select(instance.getSnapshot()),
        () => select(instance.getServerSnapshot()),
    );
    return useMemo(() => ({ value, set: instance.set, instance }), [value, instance]);
}
