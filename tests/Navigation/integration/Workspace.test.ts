import assert from 'node:assert/strict';
import test from 'node:test';
import { act, createElement, StrictMode, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { defineNavigation } from '../../../src/core/Navigation/Definition';
import { NavigationScope, useWorkspaceNavigation, useWorkspaceNavigationSelection } from '../../../src/core/Navigation/Scope';
import { BroadcastsFixture, MissingBroadcastScope } from './Broadcasts.fixture';

test('independent Broadcasts consumer resolves the closest SSR scope without a global store', () => {
    const html = renderToStaticMarkup(createElement(BroadcastsFixture));
    assert.match(html, /left:live:false/);
    assert.match(html, /right:history:false/);
    assert.throws(() => renderToStaticMarkup(createElement(MissingBroadcastScope)), /Navigation scope is missing/);
});

test('initial route policy waits for the host binding and fences a response from the previous session', async () => {
    type State = { room: string | null };
    const definition = defineNavigation<State>({
        id: 'binding-route',
        initial: { room: null },
        url: ['room'],
    });
    const dom = new JSDOM('<div id="root"></div>');
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const root = createRoot(dom.window.document.getElementById('root')!);
    const writes: string[] = [];
    let retiredSignal: AbortSignal | undefined;
    let resolveRetired!: (decision: Partial<State> | false) => void;
    const retired = new Promise<Partial<State> | false>(resolve => { resolveRetired = resolve; });

    function Room() {
        const navigation = useWorkspaceNavigation<State>(definition.id);
        return createElement('output', null, navigation.room ?? 'unselected');
    }

    function Host({ session, room, ready }: { session: string; room: string; ready: boolean }) {
        const binding = useRef<string | undefined>(undefined);
        useLayoutEffect(() => {
            binding.current = session;
            return () => { binding.current = undefined; };
        }, [session]);
        return createElement(NavigationScope<State>, {
            definition,
            scope: 'same-window',
            session,
            revision: ready,
            route: { search: `room=${room}`, write: search => { writes.push(search); } },
            policy(transition) {
                if (binding.current !== session) return false;
                if (transition.to.room === 'deferred' && !ready) return false;
                if (transition.to.room !== 'waiting') return {};
                retiredSignal = transition.signal;
                return retired;
            },
            children: createElement(Room),
        });
    }

    const render = async (session: string, room: string, ready = false) => {
        await act(async () => root.render(createElement(StrictMode, null, createElement(Host, { session, room, ready }))));
    };
    const room = () => dom.window.document.querySelector('output')?.textContent;
    try {
        await render('first-session', 'first');
        assert.equal(room(), 'first');
        await render('first-session', 'deferred');
        assert.equal(room(), 'first');
        assert.deepEqual(writes, ['room=first']);
        // Router rollback and updated product authority arrive in the same commit.
        await render('first-session', 'first', true);
        assert.equal(room(), 'deferred');
        await render('first-session', 'waiting', true);
        assert.ok(retiredSignal);
        assert.equal(retiredSignal.aborted, false);
        await render('second-session', 'second');
        assert.equal(retiredSignal.aborted, true);
        await act(async () => { resolveRetired({ room: 'waiting' }); });
        assert.equal(room(), 'second');
        assert.deepEqual(writes, ['room=first', 'room=deferred']);
    } finally {
        await act(async () => root.unmount());
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        dom.window.close();
    }
});

test('selective navigation snapshots update only the old/new active rows and keep the same command owner', async () => {
    type State = { room: string | null; directoryOpen: boolean };
    const definition = defineNavigation<State>({
        id: 'selection-rows', initial: { room: null, directoryOpen: true }, url: [],
    });
    const dom = new JSDOM('<div id="root"></div>');
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    const root = createRoot(dom.window.document.getElementById('root')!);
    const counts = new Map<string, number>();
    let command!: ReturnType<typeof useWorkspaceNavigation<State>>['set'];
    function Row({ id }: { id: string }) {
        const { value, set } = useWorkspaceNavigationSelection<State, boolean>(definition.id, state => state.room === id);
        command = set;
        counts.set(id, (counts.get(id) ?? 0) + 1);
        return createElement('button', { 'data-room': id, 'aria-pressed': value }, id);
    }
    const ids = Array.from({ length: 100 }, (_, index) => String(index));
    try {
        await act(async () => root.render(createElement(NavigationScope<State>, {
            definition, scope: 'window', session: 'actor', children: ids.map(id => createElement(Row, { id, key: id })),
        })));
        counts.clear();
        await act(async () => { await command({ room: '1' }); });
        assert.deepEqual([...counts.keys()], ['1']);
        const firstCommand = command;
        counts.clear();
        await act(async () => { await command({ room: '2' }); });
        assert.deepEqual([...counts.keys()].sort(), ['1', '2']);
        assert.equal(command, firstCommand);
        counts.clear();
        await act(async () => { await command({ directoryOpen: false }); });
        assert.equal(counts.size, 0);
        assert.equal(dom.window.document.querySelector('[data-room="2"]')?.getAttribute('aria-pressed'), 'true');
    } finally {
        await act(async () => root.unmount());
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        dom.window.close();
    }
});
