import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useTextOverflow } from '../../../src/hooks/useTextOverflow';
import { stateProps } from '../../../src/core/component-state';

test('overflow reacts to native values, ancestor state, resize and node replacement without synchronous or clean-render reads', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = { React, window: view, document: view.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals))
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    const frames = new Map<number, FrameRequestCallback>();
    const resized = new Set<() => void>();
    let id = 0, reads = 0, width = 30;
    view.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
    view.cancelAnimationFrame = n => { frames.delete(n); };
    Object.defineProperty(view, 'ResizeObserver', { value: class {
        constructor(private callback: () => void) {}
        observe() { resized.add(this.callback); }
        disconnect() { resized.delete(this.callback); }
    } });
    Object.defineProperty(view.HTMLInputElement.prototype, 'scrollWidth', {
        configurable: true,
        get(this: HTMLInputElement) {
            reads++;
            const characterWidth = this.parentElement?.getAttribute('state') === 'expanded' ? 30 : 10;
            return this.value.length * characterWidth;
        },
    });
    Object.defineProperty(view.HTMLInputElement.prototype, 'clientWidth', {
        configurable: true,
        get() { return width; },
    });
    function Probe({ value, serial, ancestorState }: { value: string; serial: number; ancestorState?: string }) {
        const overflow = useTextOverflow<HTMLInputElement>();
        return (
            <>
                <div {...stateProps(ancestorState)}>
                    <input key={serial} ref={overflow.setNode} value={value} readOnly />
                </div>
                <output>{overflow.isOverflowing ? overflow.text : '-'}</output>
            </>
        );
    }
    const root = createRoot(view.document.getElementById('root')!);
    const render = (value: string, serial = 0, ancestorState?: string) =>
        act(async () => { root.render(<StrictMode><Probe value={value} serial={serial} ancestorState={ancestorState} /></StrictMode>); });
    const flush = () => act(async () => {
        const queued = [...frames.values()];
        frames.clear();
        queued.forEach(fn => fn(0));
    });
    const output = () => view.document.querySelector('output')!.textContent;
    try {
        await render('abcdef');
        assert.equal(reads, 0);
        assert.equal(resized.size, 1, 'StrictMode leaves one resize subscription');
        await flush();
        assert.equal(output(), 'abcdef');
        assert.equal(reads, 1);
        await render('abcdef');
        await flush();
        assert.equal(reads, 1);
        await render('a');
        assert.equal(reads, 1);
        await flush();
        assert.equal(output(), '-');
        await render('abcde');
        await flush();
        assert.equal(output(), 'abcde');
        width = 100;
        await act(async () => { resized.forEach(fn => fn()); });
        await flush();
        assert.equal(output(), '-');
        const readsBeforeStateChange = reads;
        const originalInput = view.document.querySelector('input');
        await act(async () => {
            originalInput!.setAttribute('class', 'temporary');
            originalInput!.removeAttribute('class');
        });
        await flush();
        assert.equal(reads, readsBeforeStateChange, 'a batch restoring the original attribute does not dirty layout');
        await render('abcde', 0, 'expanded');
        assert.equal(view.document.querySelector('input'), originalInput, 'ancestor state retains the observed target');
        assert.equal(originalInput!.clientWidth, 100, 'ancestor state does not resize the input box');
        assert.equal(reads, readsBeforeStateChange, 'ancestor mutation defers layout reads');
        await flush();
        assert.equal(output(), 'abcde', 'inherited typography can overflow the unchanged input box');
        assert.equal(reads, readsBeforeStateChange + 1);
        await render('abcde');
        await flush();
        assert.equal(output(), '-', 'removing ancestor state invalidates overflow again');
        await render('discarded', 1);
        await render('x', 2);
        await flush();
        assert.equal(output(), '-');
        assert.equal(resized.size, 1);
    } finally {
        await act(async () => { root.unmount(); });
        assert.equal(resized.size, 0);
        assert.equal(frames.size, 0);
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
