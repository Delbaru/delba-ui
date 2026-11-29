'use client';

import { createContext, useContext, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { LayoutStore } from './Store';
import type { LayoutArea, LayoutAreas, LayoutController, LayoutOptions, LayoutRegistry, LayoutScopeProps, LayoutStorage } from './Types';

const LayoutContext = createContext<ReadonlyMap<string, LayoutStore>>(new Map());

function LayoutInstance({ id, scope, session, preferenceScope, config, children }: LayoutScopeProps) {
    const parent = useContext(LayoutContext);
    const [store] = useState(() => new LayoutStore(id, scope, session, config, preferenceScope));
    const instances = useMemo(() => new Map(parent).set(id, store), [parent, id, store]);
    useLayoutEffect(() => {
        if (config) store.configure(config);
    }, [store, config]);
    useLayoutEffect(() => {
        store.resume();
        let storage: LayoutStorage | null = null;
        try {
            storage = typeof window === 'undefined' ? null : window.localStorage;
        } catch {
            // Browser privacy policy can deny even reading the localStorage property.
        }
        store.restore(storage);
        return () => store.dispose();
    }, [store]);
    return <LayoutContext.Provider value={instances}>{children}</LayoutContext.Provider>;
}

/**
 * Provide one layout instance per real workspace, without adding DOM.
 * A session change releases old observers and gestures before the next instance is used.
 * preferenceScope may retain the same actor's widths across a reload while keeping runtime generations separate.
 * @example
 * <ui.layout.Scope id="chat" scope={windowId} session={sessionScope} config={chatLayout}>
 *     <ChatView />
 * </ui.layout.Scope>
 */
export function LayoutScope<Areas extends LayoutAreas>(props: LayoutScopeProps<Areas>) {
    return (
        <LayoutInstance
            key={JSON.stringify([props.id, props.scope, props.session, props.preferenceScope])}
            {...props}
        />
    );
}

function useLayout<Areas extends LayoutAreas>(id: string, options?: LayoutOptions<Areas>): LayoutController<Areas> {
    const instances = useContext(LayoutContext);
    const store = instances.get(id);
    if (!store) throw new Error(`[Layout:${id}] A matching ui.layout.Scope is required`);
    if (options) store.initialize(options);
    if (!store.isInitialized()) throw new Error(`[Layout:${id}] The workspace owner must declare areas before lookup`);
    const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
    useLayoutEffect(() => {
        if (options) store.configure(options);
    }, [store, options]);
    return snapshot as unknown as LayoutController<Areas>;
}

type LayoutId = keyof LayoutRegistry extends never ? string : Extract<keyof LayoutRegistry, string>;
type RegisteredAreas<Id extends string> = Id extends keyof LayoutRegistry
    ? LayoutRegistry[Id] extends LayoutAreas ? LayoutRegistry[Id] : LayoutAreas
    : LayoutAreas;

export interface LayoutBinding<Id extends string> {
    /** Read the closest instance. There is no fallback to another window or a global controller. */
    use(): LayoutController<RegisteredAreas<Id>>;
    /** Declare geometry once at the workspace owner; descendants call use() without repeating it. */
    use<Areas extends LayoutAreas>(options: LayoutOptions<Areas>): LayoutController<Areas>;
}

/**
 * Dynamic container geometry. Layout never owns routes, server resources or open flags.
 * @example
 * const layout = ui.layout('chat').use();
 * <Flex ref={layout.container} onKeyDown={layout.onKeyDown}>
 *     <Flex w={layout.task.width}>...</Flex>
 * </Flex>
 */
function bindLayout<Id extends LayoutId>(id: Id): LayoutBinding<Id> {
    return {
        use: function useBoundLayout<Areas extends LayoutAreas>(options?: LayoutOptions<Areas>) {
            return useLayout<Areas>(id, options);
        },
    } as LayoutBinding<Id>;
}

/** A reusable declaration; Scope owns the one existing store, use() only looks it up. */
export function defineLayout<const Areas extends LayoutAreas>(id: string, config: LayoutOptions<Areas>) {
    return Object.freeze({
        id, config,
        Scope: function DefinedLayoutScope(props: Omit<LayoutScopeProps<Areas>, 'id' | 'config'> & {
            config?: LayoutOptions<{ readonly [Key in keyof Areas]: LayoutArea }>;
        }) {
            return <LayoutScope {...props} id={id} config={props.config ?? config} />;
        },
        use: function useDefinedLayout() { return useLayout<Areas>(id); },
    });
}

export const layout = Object.assign(bindLayout, { Scope: LayoutScope, define: defineLayout });
