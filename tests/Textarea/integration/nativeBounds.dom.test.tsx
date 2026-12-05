import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Textarea } from '../../../src/components/Textarea/Textarea';

test('mounted native bounds survive form submission and partial length overrides', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = { React, window: view, document: view.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals))
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    const root = createRoot(view.document.getElementById('root')!);
    try {
        for (const [length, expectedMin, expectedMax] of [
            [undefined, 2, 8], [{ min: 3 }, 3, 8], [{ max: 6 }, 2, 6], [{ min: 0, max: 4 }, 0, 4],
        ] as const) {
            await act(async () => {
                root.render(<form>
                    <Textarea
                        name="draft"
                        minLength={2}
                        maxLength={8}
                        length={length}
                        defaultValue="text"
                    />
                </form>);
            });
            const field = view.document.querySelector('textarea')!;
            assert.equal(field.minLength, expectedMin);
            assert.equal(field.maxLength, expectedMax);
            assert.equal(new view.FormData(view.document.querySelector('form')!).get('draft'), 'text');
        }
    } finally {
        await act(async () => { root.unmount(); });
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        view.close();
    }
});
