import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { Flex } from '../../../src';
import { SurfaceScope } from '../../../src/core/Surface';
import { usePopup, TooltipScope, type Options } from '../../../src/core/Popup/Popup';
import { PresetStyles } from '../../../src/next-styles';

function setup() {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    class NoObserver { observe() {} unobserve() {} disconnect() {} }
    const globals = { window: dom.window, document: dom.window.document,
        HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node,
        MutationObserver: dom.window.MutationObserver, ResizeObserver: NoObserver,
        getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
        requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
        cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    dom.window.Element.prototype.getAnimations = () => [];
    dom.window.HTMLElement.prototype.scrollIntoView = () => {};
    Object.assign(dom.window, { ResizeObserver: NoObserver,
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
    const root = createRoot(dom.window.document.getElementById('root')!);
    return { dom, root, async dispose() {
        await act(async () => root.unmount());
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    } };
}

test('public Flex attaches a menu to the native host and restores focus on Escape', async () => {
    const fixture = setup();
    const doc = fixture.dom.window.document;
    const trigger = React.createRef<HTMLElement>();
    try {
        await act(async () => fixture.root.render(
            <PresetStyles>
                <Flex
                    as="section"
                    ref={trigger}
                    frontend={{ popup: { preset: 'menu', label: 'Actions', children: <button role="menuitem">Archive</button> } }}
                >Actions</Flex>
            </PresetStyles>,
        ));
        const opener = trigger.current!;
        assert.equal(opener.tagName, 'SECTION');
        assert.equal(opener.getAttribute('aria-haspopup'), 'menu');
        assert.equal(opener.getAttribute('aria-expanded'), 'false');
        opener.focus();
        await act(async () => opener.click());

        const menu = doc.getElementById(opener.getAttribute('aria-controls')!);
        assert.ok(menu);
        assert.equal(menu.getAttribute('role'), 'menu');
        assert.equal(menu.getAttribute('aria-label'), 'Actions');
        assert.equal(opener.contains(menu), false, 'the menu uses its own portal surface');
        const item = menu.querySelector<HTMLButtonElement>('[role="menuitem"]')!;
        item.focus();
        await act(async () => item.dispatchEvent(new fixture.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
        assert.equal(opener.getAttribute('aria-expanded'), 'false');
        assert.equal(doc.activeElement, opener);
    } finally { await fixture.dispose(); }
});

test('35 closed configured popup owners render only once per Surface edge', async () => {
    const fixture = setup();
    let active!: (value: boolean) => void;
    let renders = 0;
    function Owner() { renders++; usePopup({ preset: 'context', children: 'actions' }); return null; }
    const body = Array.from({ length: 35 }, (_, key) => <Owner key={key} />);
    function Fixture() {
        const [shown, setShown] = useState(true);
        active = setShown;
        return <SurfaceScope active={shown}>{body}</SurfaceScope>;
    }
    try {
        await act(async () => fixture.root.render(<Fixture />));
        const before = renders;
        await act(async () => active(false));
        assert.equal(renders - before, 35, 'closed configurations need no render-phase state reset on hide');
        const hidden = renders;
        await act(async () => active(true));
        assert.equal(renders - hidden, 35, 'reveal retains the original configured kind');
    } finally { await fixture.dispose(); }
});

test('suspension closes real portals and clears pending touch, hover and tooltip interactions', async context => {
    const fixture = setup();
    context.mock.timers.enable({ apis: ['setTimeout'] });
    let active!: (value: boolean) => void;
    let configure!: (value: Options | undefined) => void;
    let scope!: (value: boolean) => void;
    let popup!: ReturnType<typeof usePopup>;
    const menu = <button role="menuitem">Action</button>;
    function Owner() {
        const [options, setOptions] = useState<Options | undefined>({ preset: 'context', children: menu });
        configure = setOptions;
        popup = usePopup(options);
        return <><button data-trigger ref={popup.anchor as React.Ref<HTMLButtonElement>}
            onClick={popup.onClick} onContextMenu={popup.onContextMenu} onKeyDown={popup.onKeyDown}
            onPointerDown={popup.onPointerDown} onPointerMove={popup.onPointerMove}
            onPointerUp={popup.onPointerUp} onPointerCancel={popup.onPointerCancel}
            onMouseEnter={popup.onMouseEnter} onMouseLeave={popup.onMouseLeave}
            onFocus={popup.onFocus} onBlur={popup.onBlur}>Trigger</button>{popup.popup}</>;
    }
    const body = <Owner />;
    function Fixture() {
        const [shown, setShown] = useState(true);
        const [enabled, setEnabled] = useState(true);
        active = setShown;
        scope = setEnabled;
        return <PresetStyles><SurfaceScope active={shown}><TooltipScope enabled={enabled}>{body}</TooltipScope></SurfaceScope></PresetStyles>;
    }
    const trigger = () => fixture.dom.window.document.querySelector<HTMLButtonElement>('[data-trigger]')!;
    const tick = async (ms: number) => { await act(async () => context.mock.timers.tick(ms)); };
    const touch = async () => { await act(async () => {
        const event = new fixture.dom.window.Event('pointerdown', { bubbles: true });
        Object.assign(event, { pointerType: 'touch', isPrimary: true, button: 0, pointerId: 1, clientX: 10, clientY: 10 });
        trigger().dispatchEvent(event);
    }); };
    try {
        await act(async () => fixture.root.render(<Fixture />));
        await touch();
        await act(async () => active(false));
        await tick(600);
        await act(async () => active(true));
        assert.equal(popup.open, false, 'a pending long press cannot open after suspension and reveal');
        assert.equal(fixture.dom.window.document.querySelector('[role="menu"]'), null);
        await touch();
        await tick(500);
        assert.equal(popup.open, true, 'a fresh touch after reveal still opens the context menu');
        assert.ok(fixture.dom.window.document.querySelector('[role="menu"]'), 'real context portal is mounted');
        await act(async () => active(false));
        assert.equal(popup.open, false);
        assert.equal(fixture.dom.window.document.querySelector('[role="menu"]'), null, 'hidden Surface removes the portal in its commit');
        await act(async () => active(true));
        assert.equal(popup.open, false, 'the old context point does not reopen');

        await act(async () => configure({ preset: 'menu', on: 'hover', children: menu }));
        await act(async () => trigger().dispatchEvent(new fixture.dom.window.MouseEvent('mouseover', { bubbles: true })));
        assert.equal(popup.open, true);
        await act(async () => trigger().dispatchEvent(new fixture.dom.window.MouseEvent('mouseout', { bubbles: true, relatedTarget: fixture.dom.window.document.body })));
        await act(async () => active(false));
        await tick(200);
        await act(async () => configure({ preset: 'menu', on: 'click', children: menu }));
        await act(async () => trigger().click());
        assert.equal(popup.open, false, 'new click configuration stays inert while hidden');
        await act(async () => active(true));
        assert.equal(popup.open, false, 'hover state and timer cannot carry into click configuration');
        await act(async () => trigger().click());
        assert.equal(popup.open, true, 'new configuration works after reveal');
        await act(async () => active(false));
        await act(async () => configure(undefined));
        await act(async () => active(true));
        assert.equal(popup.open, false, 'removing configuration while hidden releases its state');

        await act(async () => trigger().blur());
        await act(async () => configure({ preset: 'tooltip', text: 'Hint', scoped: true }));
        await act(async () => trigger().dispatchEvent(new fixture.dom.window.MouseEvent('mouseover', { bubbles: true })));
        await act(async () => active(false));
        await tick(500);
        await act(async () => scope(false));
        await act(async () => active(true));
        assert.equal(popup.popup, null, 'scoped tooltip remains disabled outside its scope after reveal');
        await act(async () => scope(true));
        assert.equal(popup.describedBy, undefined, 'pending tooltip hover does not become active on re-admission');
    } finally { await fixture.dispose(); }
});
