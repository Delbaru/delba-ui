import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, StrictMode, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { SurfaceScope } from '../../../src/core/Surface';
import { useTextareaEditing } from '../../../src/components/Textarea/useTextareaEditing';

test('auto_grow batches resets, preserves caret and height while hidden, and remeasures on reveal', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = { React, window: view, document: view.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals))
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    const frames = new Map<number, FrameRequestCallback>();
    let serial = 0;
    view.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
    view.cancelAnimationFrame = id => { frames.delete(id); };
    Object.defineProperty(view, 'innerHeight', { configurable: true, value: 1000 });
    const sizes = { first: 80, second: 900 };
    const reads: string[] = [];
    let expectBatch = true;
    const editors = new Map<string, ReturnType<typeof useTextareaEditing>>();
    Object.defineProperty(view.HTMLTextAreaElement.prototype, 'scrollHeight', {
        configurable: true,
        get(this: HTMLTextAreaElement) {
            // Both controls must be reset before the first read, even when readonly.
            assert.equal(this.style.height, 'auto');
            if (expectBatch) {
                for (const element of view.document.querySelectorAll('textarea'))
                    assert.equal(element.style.height, 'auto');
            }
            reads.push(this.id);
            return sizes[this.id as keyof typeof sizes];
        },
    });
    function Probe({ id, value, readOnly, auto_grow }: {
        id: string; value: string; readOnly: boolean; auto_grow: boolean;
    }) {
        const target = useRef<HTMLTextAreaElement>(null);
        const editing = useTextareaEditing(target, {
            auto_grow, readOnly, rows: 2,
            autoContinue: (text, caret) => ({ value: text.slice(0, caret) + '\n- ', caret: caret + 3 }),
        }, value);
        editors.set(id, editing);
        return <textarea id={id} ref={target} defaultValue={value} readOnly={readOnly} style={{ height: '17px' }} />;
    }
    const root = createRoot(view.document.getElementById('root')!);
    const render = (visible = true, value = 'draft', auto_grow = true) => act(async () => {
        root.render(<StrictMode><SurfaceScope active={visible}>
            <div hidden={!visible}>
                <Probe id="first" value={value} readOnly={false} auto_grow={auto_grow} />
                <Probe id="second" value={value} readOnly auto_grow={auto_grow} />
            </div>
        </SurfaceScope></StrictMode>);
    });
    const flush = () => act(async () => {
        const queued = [...frames.values()];
        frames.clear();
        queued.forEach(callback => callback(0));
    });
    const first = () => view.document.getElementById('first') as HTMLTextAreaElement;
    const second = () => view.document.getElementById('second') as HTMLTextAreaElement;
    try {
        await render();
        assert.deepEqual(reads, [], 'mount does not synchronously measure');
        first().setSelectionRange(2, 2);
        await flush();
        assert.deepEqual(reads, ['first', 'second']);
        assert.equal(first().style.height, '80px');
        assert.equal(second().style.height, '400px', 'growth remains capped at 40% of viewport');
        assert.equal(first().selectionStart, 2);
        sizes.first = 24;
        sizes.second = 35;
        await render(true, 'shorter');
        assert.equal(first().style.height, '80px', 'value update keeps measured height until the shared frame');
        await flush();
        assert.equal(first().style.height, '24px', 'auto_grow also shrinks');
        assert.equal(second().style.height, '35px', 'readonly values still measure while visible');

        const retained = first();
        await act(async () => { view.dispatchEvent(new view.Event('resize')); });
        assert.equal(frames.size, 1);
        const beforeHide = reads.length;
        await render(false, 'hidden change');
        assert.equal(frames.size, 0, 'hide cancels queued resize work');
        assert.equal(first(), retained);
        assert.equal(first().style.height, '24px', 'hide preserves the last useful height');
        await act(async () => {
            view.dispatchEvent(new view.Event('resize'));
            editors.get('first')!.measure();
        });
        await flush();
        assert.equal(reads.length, beforeHide, 'hidden input and resize never measure');
        sizes.first = 52;
        await render();
        assert.equal(reads.length, beforeHide);
        await flush();
        assert.equal(first(), retained);
        assert.equal(first().style.height, '52px', 'reveal remeasures even with an unchanged native node');

        sizes.first = 0;
        await act(async () => { view.dispatchEvent(new view.Event('resize')); });
        await flush();
        assert.equal(first().style.height, '52px', 'a transient zero measurement preserves the last useful height');
        sizes.first = 52;
        expectBatch = false;

        first().value = 'a';
        first().setSelectionRange(1, 1);
        let prevented = false;
        await act(async () => {
            editors.get('first')!.continueLine({
                currentTarget: first(), key: 'Enter', defaultPrevented: false,
                nativeEvent: { isComposing: false },
                preventDefault() { prevented = true; },
            } as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
        });
        assert.equal(prevented, true);
        assert.equal(first().value, 'a\n- ');
        assert.equal(first().selectionStart, 4, 'line continuation keeps its caret before deferred measurement');
        await flush();
        assert.equal(first().selectionStart, 4);
        await render(true, 'draft', false);
        assert.equal(first().style.height, '17px', 'disabling restores the author height');
        const disabledReads = reads.length;
        await act(async () => { view.dispatchEvent(new view.Event('resize')); });
        await flush();
        assert.equal(reads.length, disabledReads);
        await render();
        assert.equal(frames.size, 1);
        await act(async () => { root.unmount(); });
        assert.equal(frames.size, 0, 'unmount cancels all pending reads');
    } finally {
        await act(async () => { root.unmount(); });
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
