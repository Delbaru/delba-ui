import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, Profiler, StrictMode, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { JSDOM } from 'jsdom';
import { SurfaceScope, useSurfaceActive } from '../../../src/core/Surface';
import { Button } from '../../../src/components/Button/Button';
import { PresetStyles } from '../../../src/next-styles';
import { ActionInvocationProvider, useActionInvocation } from '../../../src/hooks/useActionInvocation';

for (const strict of [false, true]) test('idle action hosts avoid Surface renders while committed admission guards layout, portals and pending commands (StrictMode=' + strict + ')', async () => {
    const dom = new JSDOM('<div id="root"></div><div id="portal"></div>', { pretendToBeVisual: true });
    const win = dom.window;
    const globals = {
        React, window: win, document: win.document, HTMLElement: win.HTMLElement,
        Element: win.Element, Node: win.Node, MutationObserver: win.MutationObserver,
        getComputedStyle: win.getComputedStyle.bind(win),
        requestAnimationFrame: win.requestAnimationFrame.bind(win),
        cancelAnimationFrame: win.cancelAnimationFrame.bind(win), IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    Object.assign(win, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
    win.Element.prototype.getAnimations = () => [];
    const root = createRoot(win.document.getElementById('root')!);
    let setShown!: (value: boolean) => void;
    let setVisible!: (value: boolean) => void;
    let setScope!: (value: string) => void;
    let action!: ReturnType<typeof useActionInvocation>;
    let saved!: typeof action.invoke;
    let plainCalls = 0, portalCalls = 0, escapedCalls = 0, starts = 0, successes = 0, cancellations = 0;
    let commits = 0;
    let finish!: () => void;
    let buttonStarts = 0;
    let nativeKeys = 0;
    let finishButton!: () => void;
    const hiddenAttempts: unknown[] = [];
    const sync = () => { plainCalls++; };
    function Probe() {
        action = useActionInvocation({ action: () => { starts++; return new Promise<void>(resolve => { finish = resolve; }); },
            onSuccess: () => { successes++; }, onCancel: () => { cancellations++; } });
        return null;
    }
    function LayoutAttempt() {
        const active = useSurfaceActive();
        useLayoutEffect(() => {
            if (!active && saved) hiddenAttempts.push(saved());
        }, [active]);
        return null;
    }
    const body = <>
        <Profiler id="plain-action-host" onRender={() => { commits++; }}><Button onClick={sync} onKeyDown={() => { nativeKeys++; }}>plain action</Button></Profiler>
        <Button frontend={{ action: { preset: 'default', run: () => { buttonStarts++; return new Promise<void>(resolve => { finishButton = resolve; }); } } }}>async action</Button>
        <Probe /><LayoutAttempt />
        {createPortal(<><Button onClick={() => { portalCalls++; }}>portal action</Button><LayoutAttempt /></>, win.document.getElementById('portal')!)}
        <SurfaceScope active={true}><Button onClick={() => { portalCalls++; }}>inherited action</Button></SurfaceScope>
        <SurfaceScope active={true} inherit={false}><Button onClick={() => { escapedCalls++; }}>independent action</Button></SurfaceScope>
    </>;
    function Fixture() {
        const [shown, show] = useState(true);
        const [visible, visibility] = useState(true);
        setShown = show;
        setVisible = visibility;
        return <SurfaceScope active={shown} visible={visible}>{body}</SurfaceScope>;
    }
    const fixture = <Fixture />;
    function Session() {
        const [scope, changeScope] = useState('one');
        setScope = changeScope;
        return <ActionInvocationProvider scopeKey={scope}>{fixture}</ActionInvocationProvider>;
    }
    const click = async (label: string) => { await act(async () => {
        [...win.document.querySelectorAll('button')].find(button => button.textContent === label)!.click();
    }); };
    try {
        const tree = <PresetStyles><Session /></PresetStyles>;
        await act(async () => root.render(strict ? <StrictMode>{tree}</StrictMode> : tree));
        saved = action.invoke;
        const initialCommits = commits;
        await click('plain action');
        assert.equal(plainCalls, 1);
        const plainButton = [...win.document.querySelectorAll('button')].find(button => button.textContent === 'plain action')!;
        plainButton.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true }));
        assert.equal(nativeKeys, 1, 'visible keyboard callbacks retain native event semantics');
        await act(async () => setShown(false));
        assert.ok(hiddenAttempts.length >= 2, 'normal and portal child layout effects attempt the saved invocation');
        assert.ok(hiddenAttempts.every(result => result === undefined), 'all layout attempts observe the committed hidden owner');
        assert.equal(starts, 0);
        await click('plain action');
        await click('portal action');
        await click('inherited action');
        const hiddenKey = new win.KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true });
        plainButton.dispatchEvent(hiddenKey);
        assert.equal(nativeKeys, 1, 'the committed hidden admission gates native keyboard callbacks too');
        assert.equal(hiddenKey.defaultPrevented, true);
        assert.equal(plainCalls, 1);
        assert.equal(portalCalls, 0);
        await click('independent action');
        assert.equal(escapedCalls, 1, 'inherit=false retains its independent admission');
        await act(async () => setShown(true));
        assert.equal(commits, initialCommits, 'the real idle Button host does not commit for hide/reveal');
        await act(async () => setVisible(false));
        assert.equal(saved(), undefined, 'visible=false blocks even when active=true');
        await act(async () => setVisible(true));
        assert.equal(commits, initialCommits);
        await click('async action');
        const asyncButton = [...win.document.querySelectorAll('button')].find(button => button.textContent === 'async action')!;
        assert.equal(asyncButton.disabled, true);
        assert.equal(asyncButton.getAttribute('aria-busy'), 'true');
        await act(async () => setShown(false));
        await act(async () => setShown(true));
        await click('async action');
        assert.equal(buttonStarts, 1, 'explicit managed action keeps its pending guard through hide/reveal');
        await act(async () => { finishButton(); await Promise.resolve(); });
        assert.equal(asyncButton.disabled, false);
        let pending!: ReturnType<typeof action.invoke>;
        await act(async () => { pending = saved(); });
        assert.equal(action.pending, true);
        assert.equal(starts, 1);
        await act(async () => setShown(false));
        assert.equal(saved(), undefined);
        await act(async () => setShown(true));
        assert.equal(action.pending, true);
        assert.equal(saved(), undefined, 'reveal cannot release an unsettled single command');
        await act(async () => { assert.equal(action.cancel?.(), true); });
        assert.equal(cancellations, 1);
        assert.equal(action.pending, true, 'cancellation requests do not release admission early');
        await act(async () => { finish(); await pending; });
        assert.equal(action.pending, false);
        assert.equal(successes, 1);
        await act(async () => { pending = action.invoke(); });
        await act(async () => setScope('two'));
        assert.equal(saved(), undefined, 'saved invocation cannot cross the session boundary');
        await act(async () => { finish(); await pending; });
        assert.equal(successes, 1, 'old settlement never delivers success into the new session');
        const finalInvoke = action.invoke;
        await act(async () => root.unmount());
        assert.equal(finalInvoke(), undefined, 'unmounted owner rejects saved invocation');
    } finally {
        await act(async () => root.unmount());
        win.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
