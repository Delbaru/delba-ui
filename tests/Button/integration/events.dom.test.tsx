import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, type RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Button } from '../../../src/components/Button/Button';
import { PresetStyles } from '../../../src/next-styles';

// Native events and explicit managed commands have different admission semantics.
test('native handlers run before cancellable managed actions; pending and refs remain native', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = {
        React, window: view, document: view.document,
        HTMLElement: view.HTMLElement, Element: view.Element, Node: view.Node,
        MutationObserver: view.MutationObserver,
        getComputedStyle: view.getComputedStyle.bind(view),
        requestAnimationFrame: view.requestAnimationFrame.bind(view),
        cancelAnimationFrame: view.cancelAnimationFrame.bind(view),
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals))
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    Object.assign(view, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
    view.Element.prototype.getAnimations = () => [];
    const root = createRoot(view.document.getElementById('root')!);
    const ref: RefObject<HTMLElement | null> = { current: null };
    const calls: string[] = [];
    let prevent = true;
    let finish!: () => void;
    let settle = 0;
    const managed = {
        preset: 'default' as const,
        run: () => { calls.push('managed'); return new Promise<void>(resolve => { finish = resolve; }); },
        onSettled: () => { settle++; },
    };
    try {
        await act(async () => root.render(<PresetStyles>
            <Button
                ref={ref}
                name="intent"
                value="save"
                frontend={{ action: managed }}
                onClick={event => {
                    calls.push('native');
                    if (prevent) event.preventDefault();
                }}
            >Save</Button>
        </PresetStyles>));
        const button = view.document.querySelector('button')!;
        assert.equal(ref.current, button);
        button.focus();
        assert.equal(view.document.activeElement, button);
        await act(async () => button.click());
        assert.deepEqual(calls, ['native']);
        assert.equal(button.disabled, false);
        prevent = false;
        await act(async () => button.click());
        assert.deepEqual(calls, ['native', 'native', 'managed']);
        assert.equal(button.disabled, true);
        assert.equal(button.getAttribute('aria-busy'), 'true');
        await act(async () => button.click());
        assert.equal(calls.length, 3);
        await act(async () => { finish(); await Promise.resolve(); });
        assert.equal(button.disabled, false);
        assert.equal(button.hasAttribute('aria-busy'), false);
        assert.equal(settle, 1);

        let nativeCalls = 0;
        let release!: () => void;
        const nativePending = new Promise<void>(resolve => { release = resolve; });
        await act(async () => root.render(<PresetStyles>
            <Button onClick={() => {
                nativeCalls++;
                return nativePending;
            }}>Native</Button>
        </PresetStyles>));
        const native = view.document.querySelector('button')!;
        await act(async () => { native.click(); native.click(); });
        assert.equal(nativeCalls, 2, 'native promise returns do not create managed pending');
        assert.equal(native.disabled, false);
        assert.equal(native.hasAttribute('aria-busy'), false);
        await act(async () => release());
    } finally {
        await act(async () => root.unmount());
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete (globalThis as Record<string, unknown>)[key];
        }
    }
});
