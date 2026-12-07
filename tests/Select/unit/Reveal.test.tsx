import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useSelect, type SelectController } from '../../../src/components/Select/useSelect';

test('keyboard reveals clipped options after portal sizing; hover preserves scroll and observers are released', () => {
    const dom = new JSDOM('<div id="root"></div>');
    const win = dom.window;
    const globals = { React, window: win, document: win.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    Object.assign(globalThis, globals);
    const observers: Array<{ callback: () => void; active: boolean }> = [];
    Object.defineProperty(win, 'ResizeObserver', { value: class {
        entry: typeof observers[number];
        constructor(callback: () => void) {
            this.entry = { callback, active: true };
            observers.push(this.entry);
        }
        observe() {}
        disconnect() { this.entry.active = false; }
    } });
    const root = createRoot(win.document.getElementById('root')!);
    let select: SelectController<string>;
    let viewportHeight = 0;
    const heights = [40, 100, 40];
    function Fixture() {
        select = useSelect(undefined, {
            options: heights.map((_, index) => ({ value: String(index), label: String(index) })),
            onChange() {}, multiple: false, closeOnSelect: true, showSelected: true,
            placeholder: 'Choose', loading: false, emptyMessage: 'Required', visibleOptions: 3,
            validate: () => undefined,
        });
        return <div ref={node => {
            select.popup.ref.current = node;
            if (!node) return;
            Object.defineProperties(node, {
                clientHeight: { configurable: true, get: () => viewportHeight },
                clientTop: { configurable: true, value: 1 },
            });
            node.getBoundingClientRect = () => ({ top: 200 } as DOMRect);
        }}>{heights.map((height, index) => <div key={index} ref={node => {
            select.focus.ref(index)(node);
            if (!node) return;
            node.getBoundingClientRect = () => ({
                top: 201 + heights.slice(0, index).reduce((sum, size) => sum + size, 0) - (node.parentElement?.scrollTop ?? 0),
                height,
            } as DOMRect);
        }} />)}</div>;
    }
    const key = (name: string) => act(() => select.trigger.onKeyDown({
        key: name, defaultPrevented: false, nativeEvent: {}, preventDefault() {},
    } as React.KeyboardEvent<HTMLElement>));
    try {
        act(() => root.render(<Fixture />));
        act(() => select.popup.change(true));
        key('End');
        const scrollport = select!.popup.ref.current!;
        assert.equal(scrollport.scrollTop, 0);
        viewportHeight = 80;
        act(() => observers.filter(entry => entry.active).forEach(entry => entry.callback()));
        assert.equal(scrollport.scrollTop, 100);
        act(() => select.focus.set(0));
        assert.equal(scrollport.scrollTop, 100);
        assert.equal(observers.some(entry => entry.active), false);
        key('Home');
        assert.equal(scrollport.scrollTop, 0);
        key('ArrowDown');
        assert.equal(scrollport.scrollTop, 0, 'a tall option already intersects the viewport');
        act(() => select.popup.close());
        assert.equal(observers.some(entry => entry.active), false);
    } finally {
        act(() => root.unmount());
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        win.close();
    }
});
