import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, Profiler, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Flex } from '../../../src/components/Flex/Flex';
import { SurfaceScope, useSurfaceActive } from '../../../src/core/Surface';
import { useAsyncContent } from '../../../src/core/Async/Async';
import { usePopup } from '../../../src/core/Popup/Popup';
import { PresetStyles } from '../../../src/next-styles';
import { Button } from '../../../src/components/Button/Button';
import { useActionInvocation } from '../../../src/hooks/useActionInvocation';

test('stable plain Flex trees avoid Surface broadcasts while configured mechanisms suspend and recover', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const globals = {
        window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
        Element: dom.window.Element, Node: dom.window.Node, MutationObserver: dom.window.MutationObserver,
        getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
        requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
        cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    Object.assign(dom.window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
    const root = createRoot(dom.window.document.getElementById('root')!);
    let active!: (value: boolean) => void, configure!: (value: boolean) => void;
    let commits = 0, reads: boolean[] = [], configured = false;
    let popup!: ReturnType<typeof usePopup>;
    let action!: ReturnType<typeof useActionInvocation>;
    let invocations = 0;
    const run = () => { invocations++; };
    function Mechanisms() {
        const [enabled, setEnabled] = useState(false);
        configure = setEnabled;
        configured = enabled;
        const observed = useSurfaceActive(enabled);
        reads.push(observed);
        const content = useAsyncContent(enabled ? { preset: 'default', resource: { loading: true }, timing: { delay: 0 } } : undefined, 'ready');
        popup = usePopup(enabled ? { preset: 'menu', children: 'menu' } : undefined);
        action = useActionInvocation({ action: enabled ? run : undefined });
        return <><button ref={popup.anchor as React.Ref<HTMLButtonElement>} onClick={popup.onClick}>trigger</button><div data-async>{content.children}</div></>;
    }
    const subtree = <>
        <Profiler id="plain" onRender={() => { commits++; }}>
            <Flex><Flex><input defaultValue="draft" /><Button>no action</Button></Flex></Flex>
        </Profiler>
        <Mechanisms />
    </>;
    function Fixture() {
        const [shown, setShown] = useState(true);
        active = setShown;
        return <PresetStyles><SurfaceScope active={shown}>{subtree}</SurfaceScope></PresetStyles>;
    }
    const click = async () => { await act(async () => [...dom.window.document.querySelectorAll('button')].find(button => button.textContent === 'trigger')!.click()); };
    try {
        await act(async () => root.render(<Fixture />));
        const settledCommits = commits;
        const input = dom.window.document.querySelector('input')!;
        input.value = 'unsent';
        const initialReads = reads.length;
        await act(async () => active(false));
        assert.equal(reads.length, initialReads, 'disabled mechanism does not subscribe to Surface');
        await act(async () => configure(true));
        assert.equal(configured, true);
        assert.equal(reads.at(-1), false, 'admission while hidden reads the current Surface value');
        assert.equal(action.invoke(), undefined, 'an action added while hidden reads suspension before invocation');
        assert.equal(invocations, 0);
        assert.equal(dom.window.document.querySelector('[data-async]')?.textContent, '', 'configured Async is idle while hidden');
        await click();
        assert.equal(popup.open, false, 'configured hidden Popup cannot open');
        await act(async () => active(true));
        assert.equal(reads.at(-1), true);
        assert.ok(dom.window.document.querySelector('[data-async-loading]'), 'configured Async resumes on reveal');
        await act(async () => { await action.invoke(); });
        assert.equal(invocations, 1, 'configured Action becomes invocable after reveal');
        await click();
        assert.equal(popup.open, true, 'configured Popup recovers on reveal');
        await act(async () => active(false));
        assert.equal(popup.open, false, 'suspension closes configured Popup');
        assert.equal(action.invoke(), undefined, 'configured Action blocks invocation after another suspension');
        await act(async () => active(true));
        await click();
        assert.equal(popup.open, true, 'a second reveal restores the configured input subscription');
        assert.equal(commits, settledCommits, 'unused Async/Popup do not rerender actual stable Flex descendants');
        assert.equal(dom.window.document.querySelector('input'), input);
        assert.equal(input.value, 'unsent');
        await act(async () => configure(false));
        assert.equal(action.invoke(), undefined, 'removing the action preserves the existing no-action result');
        const disabledReads = reads.length;
        await act(async () => active(false));
        assert.equal(reads.length, disabledReads, 'disabling releases the context subscription');
    } finally {
        await act(async () => root.unmount());
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
