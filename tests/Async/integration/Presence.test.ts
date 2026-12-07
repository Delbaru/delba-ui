import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { renderAsyncContent, useAsync } from '../../../src/core/Async/Async';
import type { Phase as AsyncPhase } from '../../../src/core/Async/Phase';

test('an explicit zero delay shows loading on the first commit without delaying ready content', async context => {
    const dom = new JSDOM('<div id="root"></div>');
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }

    const host = dom.window.document.getElementById('root')!;
    const root = createRoot(host);
    const commits: AsyncPhase[] = [];
    const phase = () => host.querySelector('[data-async-loading]')?.getAttribute('data-phase');

    function Consumer({ pending, delay }: { pending: boolean; delay: number }) {
        const source = pending ? { loading: true } : { data: 'content' };
        const snapshot = useAsync({ resource: source }, { delay, hide: 140 });
        useLayoutEffect(() => { commits.push(snapshot.phase); }, [snapshot.phase]);
        return renderAsyncContent(snapshot, { loading: 'skeleton', reserveLoadingSpace: true }, 'content').children;
    }

    const render = (pending: boolean, delay: number) => act(async () => {
        root.render(createElement(Consumer, { pending, delay }));
    });
    const advance = (duration: number) => act(async () => {
        context.mock.timers.tick(duration);
    });

    try {
        context.mock.timers.enable({ apis: ['setTimeout'] });
        await render(true, 0);
        assert.deepEqual(commits, ['visible']);
        assert.equal(phase(), 'visible');

        await render(false, 0);
        assert.equal(commits.at(-1), 'leaving');
        assert.equal(phase(), undefined);
        assert.equal(host.textContent, 'content');
        await advance(139);
        assert.equal(phase(), undefined);
        assert.equal(host.textContent, 'content');
        await advance(1);
        assert.equal(commits.at(-1), 'idle');
        assert.equal(host.textContent, 'content');

        await render(true, 120);
        assert.equal(phase(), 'waiting');
        await advance(119);
        assert.equal(phase(), 'waiting');
        await render(false, 120);
        await advance(120);
        assert.equal(host.textContent, 'content');
        assert.equal(phase(), undefined);

        await render(true, 120);
        await advance(120);
        assert.equal(phase(), 'visible');
    } finally {
        await act(async () => root.unmount());
        context.mock.timers.reset();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        dom.window.close();
    }
});

test('the ready layout frame preserves an edited input and focus when its reveal completes', async context => {
    const dom = new JSDOM('<div id="root"></div>');
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const host = dom.window.document.getElementById('root')!;
    const root = createRoot(host);
    function Consumer({ pending }: { pending: boolean }) {
        const state = useAsync({ resource: pending ? { loading: true } : { data: 'ready' } }, { delay: 0, hide: 140 });
        return renderAsyncContent(state, { loading: 'skeleton', fillLoading: true }, [
            createElement('input', { key: 'input', defaultValue: 'draft' }),
            createElement('button', { key: 'button', type: 'button' }, 'Save'),
        ]).children;
    }
    try {
        context.mock.timers.enable({ apis: ['setTimeout'] });
        await act(async () => root.render(createElement(Consumer, { pending: true })));
        await act(async () => root.render(createElement(Consumer, { pending: false })));
        const input = host.querySelector('input')!;
        assert.ok(input, 'ready content is interactive before the exit timer finishes');
        assert.ok(input.parentElement?.hasAttribute('data-reveal'));
        input.value = 'edited draft';
        const save = host.querySelector('button')!;
        save.focus();
        await act(async () => context.mock.timers.tick(140));
        assert.equal(host.querySelector('input'), input);
        assert.equal(input.value, 'edited draft');
        assert.equal(dom.window.document.activeElement, save);
        assert.equal(input.parentElement?.hasAttribute('data-reveal'), false);
    } finally {
        await act(async () => root.unmount());
        context.mock.timers.reset();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        dom.window.close();
    }
});
