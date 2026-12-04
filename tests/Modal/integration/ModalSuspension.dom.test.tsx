import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Modal, ModalProvider } from '../../../src/components/Modal';
import { PresetStyles } from '../../../src/next-styles';
import { SurfaceScope } from '../../../src/core/Surface';
import { useActionInvocation } from '../../../src/hooks/useActionInvocation';

test('suspension retains nested editor state and portal targets while releasing active modal behavior', async () => {
    const dom = new JSDOM('<!doctype html><div id="root"></div>', {
        url: 'http://localhost',
        pretendToBeVisual: true,
    });
    const view = dom.window;
    const frames = new Map<number, FrameRequestCallback>();
    let frameId = 0;
    view.requestAnimationFrame = (callback) => {
        frames.set(++frameId, callback);
        return frameId;
    };
    view.cancelAnimationFrame = id => { frames.delete(id); };
    class Observer {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    Object.defineProperty(view.HTMLElement.prototype, 'getClientRects', {
        configurable: true,
        value(this: HTMLElement) {
            return this.closest('[hidden]') ? [] : [new view.DOMRect(0, 0, 100, 20)];
        },
    });
    const globals = {
        React,
        window: view,
        document: view.document,
        Element: view.Element,
        HTMLElement: view.HTMLElement,
        SVGElement: view.SVGElement,
        Node: view.Node,
        Event: view.Event,
        CustomEvent: view.CustomEvent,
        KeyboardEvent: view.KeyboardEvent,
        MouseEvent: view.MouseEvent,
        MutationObserver: view.MutationObserver,
        ResizeObserver: Observer,
        IntersectionObserver: Observer,
        requestAnimationFrame: view.requestAnimationFrame.bind(view),
        cancelAnimationFrame: view.cancelAnimationFrame.bind(view),
        getComputedStyle: view.getComputedStyle.bind(view),
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const host = view.document.getElementById('root')!;
    const root = createRoot(host);
    const file = new view.File(['private draft'], 'draft.txt');
    const mounts = new Map<string, number>();
    const unmounts = new Map<string, number>();
    let closeRequests = 0;

    function Editor({ name }: { name: string }) {
        const [draft, setDraft] = useState<{ text: string; file: File | null }>({ text: '', file: null });
        useEffect(() => {
            mounts.set(name, (mounts.get(name) ?? 0) + 1);
            return () => { unmounts.set(name, (unmounts.get(name) ?? 0) + 1); };
        }, [name]);
        return (
            <>
                <button
                    data-edit={name}
                    onClick={() => setDraft({ text: 'unsaved', file })}
                >
                    Edit
                </button>
                <input
                    aria-label={name}
                    data-editor={name}
                    value={draft.text}
                    readOnly
                />
                <output data-file={name}>{draft.file?.name}</output>
            </>
        );
    }

    type Decision = 'cancel' | 'confirm';
    function DecisionButton({ value, onDecision }: { value: Decision; onDecision?: (value: Decision) => void }) {
        const action = useActionInvocation({ action: () => onDecision?.(value) });
        return <button data-decision={value} onClick={() => void action.invoke()}>{value}</button>;
    }
    function Fixture({ open = true, suspended = false, other = false, decision = false, decisionSuspended = false, onDecision }: {
        open?: boolean;
        suspended?: boolean;
        other?: boolean;
        decision?: boolean;
        decisionSuspended?: boolean;
        onDecision?: (value: Decision) => void;
    }) {
        return (
            <PresetStyles><ModalProvider>
                <button data-outside>Retry</button>
                <SurfaceScope active={!suspended}>
                <Modal
                    open={open}
                    onOpenChange={() => { closeRequests++; }}
                    aria-label="workspace"
                >
                    <Editor name="outer" />
                    <Modal
                        open
                        onOpenChange={() => { closeRequests++; }}
                        aria-label="nested"
                        scroll={{ layout: 'column', overflow: 'hidden', gutter: false }}
                        drag={{ handle: '[data-drag="inner"]' }}
                    >
                        <div data-drag="inner">Move dialog</div>
                        <Editor name="inner" />
                    </Modal>
                    <Modal
                        open={decision}
                        inheritSuspension={false}
                        suspended={decisionSuspended}
                        onOpenChange={() => onDecision?.('cancel')}
                        aria-label="navigation decision"
                    >
                        <DecisionButton value="cancel" onDecision={onDecision} />
                        <DecisionButton value="confirm" onDecision={onDecision} />
                    </Modal>
                </Modal>
                </SurfaceScope>
                <ModalProvider>
                    <Modal
                        open={other}
                        onOpenChange={() => { closeRequests++; }}
                        aria-label="unrelated"
                    >
                        <button data-other>Other action</button>
                    </Modal>
                </ModalProvider>
            </ModalProvider></PresetStyles>
        );
    }

    const render = async (props: React.ComponentProps<typeof Fixture> = {}) => {
        await act(async () => { root.render(<Fixture {...props} />); });
    };
    const paint = async () => {
        await act(async () => {
            const pending = [...frames.values()];
            frames.clear();
            for (const callback of pending) callback(0);
        });
    };
    const enter = async () => { await paint(); await paint(); await paint(); };
    const editor = (name: string) => view.document.querySelector<HTMLInputElement>(`[data-editor="${name}"]`)!;
    const click = (selector: string) => {
        const target = view.document.querySelector<HTMLElement>(selector);
        assert.ok(target);
        act(() => { target.dispatchEvent(new view.MouseEvent('click', { bubbles: true })); });
    };
    const pointer = (target: EventTarget, type: string, x: number, y: number) => {
        const event = new view.MouseEvent(type, { button: 0, clientX: x, clientY: y, bubbles: true });
        Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } });
        act(() => { target.dispatchEvent(event); });
    };

    try {
        await render();
        await enter();
        click('[data-edit="inner"]');
        const inner = editor('inner');
        const innerPanel = inner.closest<HTMLElement>('[role="dialog"]')!;
        const viewport = inner.parentElement!;
        assert.equal(viewport.style.overflowY, 'hidden');
        const innerTarget = inner.closest('[role="dialog"]')!.parentElement!.parentElement;
        const drag = view.document.querySelector<HTMLElement>('[data-drag="inner"]')!;
        pointer(drag, 'pointerdown', 50, 50);
        pointer(view.document, 'pointermove', 110, 90);
        pointer(view.document, 'pointerup', 110, 90);
        const draggedOffset = innerPanel.style.translate;
        assert.notEqual(draggedOffset, '0px 0px');
        assert.notEqual(draggedOffset, '');
        assert.equal(inner.value, 'unsaved');
        assert.equal(view.document.querySelector('[data-file="inner"]')?.textContent, 'draft.txt');
        assert.equal(view.document.documentElement.style.overflow, 'hidden');

        await render({ suspended: true });
        await enter();
        assert.equal(editor('inner'), inner);
        assert.equal(inner.parentElement, viewport);
        assert.equal(inner.closest('[role="dialog"]')!.parentElement!.parentElement, innerTarget);
        assert.ok(inner.closest('[hidden]'));
        assert.ok(editor('outer').closest('[hidden]'));
        assert.equal(mounts.get('inner'), 1);
        assert.equal(unmounts.get('inner') ?? 0, 0);
        assert.equal(view.document.documentElement.style.overflow, '');
        const retry = view.document.querySelector<HTMLButtonElement>('[data-outside]')!;
        act(() => retry.focus());
        const escape = new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        act(() => { retry.dispatchEvent(escape); });
        assert.equal(escape.defaultPrevented, false);
        assert.equal(closeRequests, 0);

        for (const choice of ['cancel', 'confirm'] as const) {
            let settle!: (value: Decision) => void;
            const answer = new Promise<Decision>((resolve) => { settle = resolve; });
            await render({ suspended: true, decision: true, onDecision: settle });
            await enter();
            const decisionButton = view.document.querySelector<HTMLElement>(`[data-decision="${choice}"]`)!;
            assert.equal(decisionButton.closest('[hidden]'), null);
            assert.ok(inner.closest('[hidden][inert]'));
            assert.equal(view.document.documentElement.style.overflow, 'hidden');
            click(`[data-decision="${choice}"]`);
            assert.equal(await answer, choice);
            await render({ suspended: true });
        }
        // Opting out of inherited suspension does not bypass an explicit owner pause.
        await render({ suspended: true, decision: true, decisionSuspended: true });
        assert.ok(view.document.querySelector('[data-decision="cancel"]')?.closest('[hidden][inert]'));
        await render({ suspended: true });
        assert.equal(view.document.documentElement.style.overflow, '');

        await render({ suspended: true, other: true });
        await enter();
        const other = view.document.querySelector<HTMLButtonElement>('[data-other]')!;
        assert.equal(view.document.activeElement, other);
        assert.equal(view.document.documentElement.style.overflow, 'hidden');
        await render({ other: true });
        await enter();
        assert.equal(editor('inner'), inner);
        assert.equal(inner.value, 'unsaved');
        assert.equal(view.document.activeElement, other);
        assert.equal(inner.closest('[hidden]'), null);
        assert.equal(innerPanel.style.translate, draggedOffset);

        await render();
        await enter();
        act(() => retry.focus());
        const tab = new view.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        act(() => { retry.dispatchEvent(tab); });
        assert.equal(tab.defaultPrevented, true);
        assert.ok(innerPanel.contains(view.document.activeElement));
        act(() => retry.focus());
        const resumedEscape = new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        act(() => { retry.dispatchEvent(resumedEscape); });
        assert.equal(resumedEscape.defaultPrevented, true);
        assert.equal(closeRequests, 1);

        // A single owner update can revoke both visibility and requested open state.
        await render({ open: false, suspended: true });
        assert.equal(view.document.querySelector('[data-editor="inner"]'), null);
        assert.equal(unmounts.get('inner'), 1);
        await render();
        await enter();
        assert.equal(editor('inner').value, '');
        assert.equal(view.document.querySelector('[data-file="inner"]')?.textContent, '');

        // Closing an already-suspended editor also discards its retained subtree immediately.
        click('[data-edit="inner"]');
        await render({ suspended: true });
        await render({ open: false, suspended: true });
        assert.equal(view.document.querySelector('[data-editor="inner"]'), null);
        assert.equal(unmounts.get('inner'), 2);

        // Development effect replay must not leave a scroll-lock lease or replace a retained portal.
        await act(async () => {
            root.render(<React.StrictMode><Fixture /></React.StrictMode>);
        });
        await enter();
        click('[data-edit="inner"]');
        const strictInner = editor('inner');
        await act(async () => {
            root.render(<React.StrictMode><Fixture suspended /></React.StrictMode>);
        });
        await enter();
        assert.equal(editor('inner'), strictInner);
        assert.equal(strictInner.value, 'unsaved');
        assert.ok(strictInner.closest('[hidden][inert]'));
        assert.equal(view.document.documentElement.style.overflow, '');
        await act(async () => root.render(null));
        assert.equal(view.document.querySelector('[role="dialog"]'), null);
        assert.equal(view.document.documentElement.style.overflow, '');
    } finally {
        await act(async () => root.unmount());
        frames.clear();
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
