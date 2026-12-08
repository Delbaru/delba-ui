import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, StrictMode, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useHoverTransform } from '../../../src/hooks/useHoverTransform';

test('closest hover shares button focus, ignores touch, observes disabling and cleans replaced nodes', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = { React, window: view, document: view.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    view.matchMedia = (() => ({ matches: false })) as unknown as typeof view.matchMedia;
    function Probe({ serial = 0, source = 'closest', useOrigin = false }: {
        serial?: number;
        source?: 'closest' | 'self' | 'parent';
        useOrigin?: boolean;
    }) {
        const origin = useRef<HTMLSpanElement | null>(null);
        const ref = useHoverTransform({ effect: 'transform', source }, useOrigin ? { ref: origin } : undefined);
        return <button><span data-branch="" tabIndex={0} ref={origin}><span key={serial} data-layer="" ref={ref}>Label</span></span></button>;
    }
    const root = createRoot(view.document.getElementById('root')!);
    const pointer = (button: Element, type: string, pointerType = 'mouse') => {
        const event = new view.Event(type);
        Object.defineProperty(event, 'pointerType', { value: pointerType });
        button.dispatchEvent(event);
    };
    try {
        await act(async () => { root.render(<StrictMode><Probe /></StrictMode>); });
        const button = view.document.querySelector('button')!;
        const layer = button.querySelector('[data-layer]')!;
        pointer(button, 'pointerenter', 'touch');
        assert.equal(layer.hasAttribute('data-hover-active'), false);
        pointer(button, 'pointerenter');
        assert.equal(layer.hasAttribute('data-hover-active'), true);
        pointer(button, 'pointercancel');
        assert.equal(layer.hasAttribute('data-hover-active'), false);
        button.focus();
        assert.equal(layer.hasAttribute('data-hover-active'), true);
        await act(async () => { button.disabled = true; });
        assert.equal(layer.hasAttribute('data-hover-active'), false);
        await act(async () => { button.disabled = false; });
        button.blur();
        pointer(button, 'pointerleave');
        pointer(button, 'pointerenter');
        await act(async () => { button.setAttribute('aria-disabled', 'true'); });
        assert.equal(layer.hasAttribute('data-hover-active'), false);
        await act(async () => { button.removeAttribute('aria-disabled'); });
        assert.equal(layer.hasAttribute('data-hover-active'), true);
        await act(async () => { layer.setAttribute('aria-disabled', 'true'); });
        assert.equal(layer.hasAttribute('data-hover-active'), false, 'target disabled state suppresses a parent source');
        await act(async () => { layer.removeAttribute('aria-disabled'); });
        assert.equal(layer.hasAttribute('data-hover-active'), true);
        const branch = button.querySelector('[data-branch]')!;
        await act(async () => { branch.setAttribute('inert', ''); });
        assert.equal(layer.hasAttribute('data-hover-active'), false, 'an inert branch between target and source suppresses hover');
        await act(async () => { branch.removeAttribute('inert'); });
        assert.equal(layer.hasAttribute('data-hover-active'), true);
        await act(async () => { root.render(<StrictMode><Probe serial={1} /></StrictMode>); });
        assert.equal(layer.hasAttribute('data-hover-active'), false, 'detached target loses state');
        const replacement = button.querySelector('[data-layer]')!;
        pointer(button, 'pointerenter');
        assert.equal(replacement.hasAttribute('data-hover-active'), true);
        await act(async () => { root.render(<StrictMode><Probe source="self" useOrigin /></StrictMode>); });
        const publicHost = button.querySelector<HTMLElement>('[data-branch]')!;
        const privateLayer = button.querySelector('[data-layer]')!;
        publicHost.focus();
        assert.equal(privateLayer.hasAttribute('data-hover-active'), true, 'focus belongs to the public host');
        publicHost.blur();
        pointer(publicHost, 'pointerenter');
        assert.equal(privateLayer.hasAttribute('data-hover-active'), true, 'public host padding activates its private layer');
        await act(async () => { root.render(<StrictMode><Probe source="parent" useOrigin /></StrictMode>); });
        pointer(button, 'pointerenter');
        assert.equal(privateLayer.hasAttribute('data-hover-active'), true, 'parent is relative to the public host');
        await act(async () => { root.unmount(); });
        pointer(button, 'pointerenter');
        assert.equal(privateLayer.hasAttribute('data-hover-active'), false, 'public origin is disconnected on disposal');
        assert.equal(replacement.hasAttribute('data-hover-active'), false, 'disposed source has no listeners');
    } finally {
        await act(async () => { root.unmount(); });
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
