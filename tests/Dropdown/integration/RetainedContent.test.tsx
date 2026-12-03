import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, createContext, Profiler, useCallback, useContext, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Dropdown } from '../../../src/components/Dropdown/Dropdown';
import { DropdownAncestors } from '../../../src/components/Dropdown/Dropdown.model';
import { SurfaceScope } from '../../../src/core/Surface';
import { PresetStyles } from '../../../src/next-styles';

test('retained Dropdown content survives Surface edges and uses fresh controlled close callbacks and ancestry', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const win = dom.window;
    class NoObserver { observe() {} unobserve() {} disconnect() {} }
    win.Element.prototype.getAnimations = () => [];
    win.HTMLElement.prototype.scrollIntoView = () => {};
    win.HTMLElement.prototype.getClientRects = () => [new win.DOMRect(0, 0, 100, 20)] as unknown as DOMRectList;
    Object.assign(win, {
        ResizeObserver: NoObserver,
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    });
    const frames = new Map<number, FrameRequestCallback>();
    let serial = 0;
    win.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
    win.cancelAnimationFrame = id => { frames.delete(id); };
    const globals = {
        React, window: win, document: win.document, HTMLElement: win.HTMLElement,
        Element: win.Element, Node: win.Node, MutationObserver: win.MutationObserver,
        ResizeObserver: NoObserver, getComputedStyle: win.getComputedStyle.bind(win),
        requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame,
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    const root = createRoot(win.document.getElementById('root')!);
    let show!: (visible: boolean) => void;
    let label!: (value: string) => void;
    let version!: (value: number) => void;
    let ancestors!: (value: string[]) => void;
    let savedClose!: () => void;
    let closeDuringOpening!: () => void;
    let renders = 0, nestedRenders = 0, ancestryRenders = 0;
    const changes: { version: number; open: boolean; reason: string }[] = [];
    const CloseSignal = createContext(0);
    function LayoutClose({ close }: { close: () => void }) {
        const signal = useContext(CloseSignal);
        useLayoutEffect(() => { if (signal) close(); }, [signal, close]);
        return null;
    }
    function Ancestry() {
        ancestryRenders++;
        const ids = useContext(DropdownAncestors);
        return <output data-ancestry>{ids.join(' ')}</output>;
    }
    const nestedContent = () => {
        nestedRenders++;
        return <><Ancestry /><input data-nested defaultValue="nested draft" /></>;
    };
    function Fixture() {
        const [visible, setVisible] = useState(true);
        const [text, setText] = useState('Original');
        const [callbackVersion, setVersion] = useState(1);
        const [parentIds, setParentIds] = useState<string[]>([]);
        const [open, setOpen] = useState(false);
        const [closeSignal, setCloseSignal] = useState(0);
        show = setVisible; label = setText; version = setVersion; ancestors = setParentIds;
        closeDuringOpening = () => { setOpen(true); setCloseSignal(value => value + 1); };
        const content = useCallback((close: () => void) => {
            renders++;
            savedClose = close;
            return <>
                <LayoutClose close={close} />
                <button role="menuitem" data-close onClick={close}>{text}</button>
                <input data-draft defaultValue="retained draft" />
                <Dropdown trigger={<button data-nested-trigger>Nested</button>}>
                    {nestedContent}
                </Dropdown>
            </>;
        }, [text]);
        return <PresetStyles><SurfaceScope active={visible}>
            <CloseSignal.Provider value={closeSignal}>
            <DropdownAncestors.Provider value={parentIds}>
                <Dropdown open={open} onOpenChange={(next, reason) => {
                    changes.push({ version: callbackVersion, open: next, reason });
                    setOpen(next);
                }} trigger={<button data-trigger>Open</button>}>
                    {content}
                </Dropdown>
            </DropdownAncestors.Provider>
            </CloseSignal.Provider>
        </SurfaceScope></PresetStyles>;
    }
    const trigger = () => win.document.querySelector<HTMLButtonElement>('[data-trigger]')!;
    const flush = () => act(async () => {
        const queued = [...frames.values()];
        frames.clear();
        queued.forEach(callback => callback(0));
    });
    try {
        await act(async () => root.render(<Fixture />));
        const firstRenders = { renders, nestedRenders, ancestryRenders };
        const draft = win.document.querySelector<HTMLInputElement>('[data-draft]')!;
        draft.value = 'unsaved text';
        const initialClose = savedClose;
        const initialAncestors = win.document.querySelector('[data-ancestry]')!.textContent;
        await act(async () => show(false));
        await act(async () => trigger().click());
        assert.deepEqual(changes, [], 'hidden closed trigger must not request opening');
        await act(async () => show(true));
        assert.deepEqual({ renders, nestedRenders, ancestryRenders }, firstRenders,
            'Surface edges retain content and do not rebroadcast unchanged ancestor identities');
        assert.equal(win.document.querySelector('[data-draft]'), draft);
        assert.equal(draft.value, 'unsaved text');
        await act(async () => version(2));
        await act(async () => closeDuringOpening());
        assert.equal(trigger().getAttribute('aria-expanded'), 'false');
        assert.deepEqual(changes.at(-1), { version: 2, open: false, reason: 'content' },
            'a retained child layout effect sees the newly committed open state and callback');
        trigger().focus();
        await act(async () => trigger().dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
        await flush();
        assert.equal(trigger().getAttribute('aria-expanded'), 'true');
        assert.equal(win.document.activeElement, win.document.querySelector('[data-close]'), 'keyboard opening retains first-item focus');
        await act(async () => initialClose());
        assert.deepEqual(changes.at(-1), { version: 2, open: false, reason: 'content' },
            'the originally retained close delegates to the latest committed owner callback');
        assert.equal(win.document.activeElement, trigger(), 'close preserves the existing return-focus policy');
        assert.equal(savedClose, initialClose);
        assert.equal(renders, firstRenders.renders);
        await act(async () => label('Fresh data'));
        assert.equal(win.document.querySelector('[data-close]')!.textContent, 'Fresh data');
        assert.equal(renders, firstRenders.renders + 1, 'a replaced renderer recomputes retained live content');
        assert.equal(win.document.querySelector('[data-draft]'), draft);
        await act(async () => ancestors(['new-parent']));
        assert.notEqual(win.document.querySelector('[data-ancestry]')!.textContent, initialAncestors);
        assert.ok(win.document.querySelector('[data-ancestry]')!.textContent!.startsWith('new-parent '));
        await act(async () => trigger().click());
        assert.equal(trigger().getAttribute('aria-expanded'), 'true');
        await act(async () => show(false));
        assert.equal(trigger().getAttribute('aria-expanded'), 'false');
        assert.deepEqual(changes.at(-1), { version: 2, open: false, reason: 'disabled' });
        await act(async () => show(true));
        assert.equal(trigger().getAttribute('aria-expanded'), 'false', 'hidden menus cannot reopen on reveal');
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

test('stable closed Dropdown hosts skip Surface commits, reject hidden opening and conceal an exiting portal immediately', async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const win = dom.window;
    class NoObserver { observe() {} unobserve() {} disconnect() {} }
    const unfinished = new Promise<Animation>(() => {});
    const animation = { playState: 'running', effect: { getComputedTiming: () => ({ endTime: 60000 }) }, finished: unfinished };
    win.Element.prototype.getAnimations = () => [animation as unknown as Animation];
    win.HTMLElement.prototype.getClientRects = () => [new win.DOMRect(0, 0, 100, 20)] as unknown as DOMRectList;
    Object.assign(win, {
        ResizeObserver: NoObserver,
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    });
    const frames = new Map<number, FrameRequestCallback>();
    let serial = 0;
    win.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
    win.cancelAnimationFrame = id => { frames.delete(id); };
    const globals = {
        React, window: win, document: win.document, HTMLElement: win.HTMLElement,
        Element: win.Element, Node: win.Node, MutationObserver: win.MutationObserver,
        ResizeObserver: NoObserver, CSSAnimation: class {}, getComputedStyle: win.getComputedStyle.bind(win),
        requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame,
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    const root = createRoot(win.document.getElementById('root')!);
    let show!: (value: boolean) => void;
    let close!: () => void;
    let commits = 0;
    const changes: boolean[] = [];
    const body = <Profiler id="closed-dropdown" onRender={() => { commits++; }}>
        <Dropdown trigger={<button data-trigger>Open</button>}
            onOpenChange={next => { changes.push(next); }}
            panel={{ portal: true, 'data-painted': 'true', style: { animationDuration: '60s' } }}>
            {done => { close = done; return <input data-retained defaultValue="draft" />; }}
        </Dropdown>
    </Profiler>;
    function Fixture() {
        const [visible, setVisible] = useState(true);
        show = setVisible;
        return <PresetStyles><SurfaceScope active={visible}>{body}</SurfaceScope></PresetStyles>;
    }
    const trigger = () => win.document.querySelector<HTMLButtonElement>('[data-trigger]')!;
    const panel = () => win.document.getElementById(trigger().getAttribute('aria-controls')!)!;
    try {
        await act(async () => root.render(<Fixture />));
        const before = commits;
        const retained = win.document.querySelector<HTMLInputElement>('[data-retained]')!;
        retained.value = 'unsaved';
        await act(async () => show(false));
        await act(async () => show(true));
        assert.equal(commits, before, 'a stable fully closed Dropdown subtree performs zero Surface-driven commits');
        await act(async () => show(false));
        await act(async () => {
            trigger().click();
            trigger().dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        });
        assert.deepEqual(changes, [], 'programmatic pointer and keyboard requests are denied before onOpenChange');
        assert.equal(trigger().getAttribute('aria-expanded'), 'false');
        assert.equal(win.document.querySelector('[data-retained]'), retained);
        assert.equal(retained.value, 'unsaved');
        await act(async () => show(true));
        await act(async () => trigger().click());
        assert.equal(trigger().getAttribute('aria-expanded'), 'true');
        assert.equal(panel().hidden, false);
        await act(async () => close());
        assert.equal(trigger().getAttribute('aria-expanded'), 'false');
        assert.equal(win.document.querySelector<HTMLElement>('[data-painted]')!.hidden, false,
            'the deliberately unfinished exit remains present before suspension');
        await act(async () => show(false));
        assert.equal(panel().hidden, true, 'Surface hide conceals the closing portal before its animation finishes');
        await act(async () => show(true));
        await act(async () => trigger().click());
        assert.equal(trigger().getAttribute('aria-expanded'), 'true');
        await act(async () => show(false));
        assert.equal(panel().hidden, true, 'an open portal also hides immediately');
        assert.equal(trigger().getAttribute('aria-expanded'), 'false');
        assert.deepEqual(changes, [true, false, true, false]);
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
