import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { defineCollection, useCollection } from '../../../src/core/Collection/Collection';

const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const definition = defineCollection<{ id: string }>('explicit');
test('explicit activation preserves plain clicks, modifiers, range and nested controls', () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const win = dom.window;
    Object.assign(globalThis, { React, window: win, document: win.document, IS_REACT_ACT_ENVIRONMENT: true });
    const host = win.document.getElementById('root')!;
    const root = createRoot(host);
    let selected: readonly string[] = [];
    function Fixture() {
        const collection = useCollection(definition, rows, { activation: 'explicit' });
        selected = collection.ids;
        return <div>{rows.map(row => {
            const item = collection.item(row.id);
            return <div key={row.id} data-row={row.id} tabIndex={0} onClick={item.onClick} onKeyDown={item.onKeyDown}>
                {row.id}<button data-nested type="button">Action</button>
            </div>;
        })}</div>;
    }
    const click = (id: string, init: MouseEventInit = {}, nested = false) => {
        const node = host.querySelector(`[data-row="${id}"]${nested ? ' button' : ''}`)!;
        act(() => node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, ...init })));
    };
    try {
        act(() => root.render(<Fixture />));
        click('a'); assert.deepEqual(selected, []);
        click('a', { ctrlKey: true }); assert.deepEqual(selected, ['a']);
        click('c', {}, true); assert.deepEqual(selected, ['a']);
        click('c', { shiftKey: true }); assert.deepEqual([...selected].sort(), ['a','b','c']);
        click('b'); assert.deepEqual([...selected].sort(), ['a','c']);
        click('a'); click('c'); assert.deepEqual(selected, []);
        const a = host.querySelector('[data-row="a"]')!;
        act(() => a.dispatchEvent(new win.KeyboardEvent('keydown', { key: ' ', ctrlKey: true, bubbles: true, cancelable: true })));
        assert.deepEqual(selected, ['a']);
    } finally { act(() => root.unmount()); win.close(); }
});
