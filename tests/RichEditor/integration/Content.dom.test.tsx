import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import type { LexicalEditor } from 'lexical';

test('a consumer document keeps its own host and typography, placeholder and editor context', async () => {
    const dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true });
    const view = dom.window;
    const globals = {
        React,
        window: view,
        document: view.document,
        navigator: view.navigator,
        Element: view.Element,
        HTMLElement: view.HTMLElement,
        Node: view.Node,
        Text: view.Text,
        MutationObserver: view.MutationObserver,
        getComputedStyle: view.getComputedStyle.bind(view),
        requestAnimationFrame: view.requestAnimationFrame.bind(view),
        cancelAnimationFrame: view.cancelAnimationFrame.bind(view),
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const root = createRoot(view.document.getElementById('root')!);
    let editor: LexicalEditor | undefined;
    try {
        // Lexical's DOM capability is determined during module evaluation.
        const { RichEditor, RichEditorContent, richEditorClasses } = await import('../../../src/core/RichEditor');
        const { useLexicalComposerContext } = await import('@lexical/react/LexicalComposerContext');
        function ConsumerPlugin() {
            const [instance] = useLexicalComposerContext();
            useEffect(() => { editor = instance; }, [instance]);
            return null;
        }
        await act(async () => root.render(
            <RichEditor
                initialConfig={{ namespace: 'test-document', onError: error => { throw error; } }}
                lists={false}
                links={false}
                afterPlugins={<ConsumerPlugin />}
            >
                <div data-document="consumer">
                    <RichEditorContent
                        document={false}
                        unstyled
                        editable={{ id: 'document', className: 'consumer-typography', 'aria-label': 'Document' }}
                        placeholder={<span data-placeholder>Enter text</span>}
                    />
                </div>
            </RichEditor>,
        ));
        const editable = view.document.getElementById('document')!;
        assert.ok(editable);
        assert.equal(editable.getAttribute('contenteditable'), 'true');
        assert.equal(editable.parentElement?.getAttribute('data-document'), 'consumer');
        assert.equal(editable.className, 'consumer-typography');
        assert.equal(editable.getAttribute('aria-label'), 'Document');
        assert.equal(view.document.querySelector('[data-placeholder]')?.textContent, 'Enter text');
        assert.equal(editor?.getRootElement(), editable);
        assert.ok(!editable.classList.contains(richEditorClasses.content!));
    } finally {
        await act(async () => root.unmount());
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
