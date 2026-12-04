import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { frontend } from '@delba/frontend';
import { ProjectActivity } from './ProjectActivity.fixture';

test('collection target, user cancellation, recovery and near-edge loading stay viewport-local', async () => {
    const dom = new JSDOM('<!doctype html><main></main>', { pretendToBeVisual: true });
    const view = dom.window;
    const frames = new Map<number, FrameRequestCallback>();
    let frameId = 0;
    view.requestAnimationFrame = callback => {
        frames.set(++frameId, callback);
        return frameId;
    };
    view.cancelAnimationFrame = id => { frames.delete(id); };
    let viewportHeight = 240;
    const positions = new WeakMap<HTMLElement, number>();
    const rows = (node: HTMLElement) => [...node.querySelectorAll('[data-activity-id]')];
    const clamp = (node: HTMLElement, top: number) =>
        Math.max(0, Math.min(top, node.scrollHeight - node.clientHeight));
    const prototype = view.HTMLElement.prototype;
    Object.defineProperties(prototype, {
        clientHeight: { get(this: HTMLElement) { return this.getAttribute('role') === 'region' ? viewportHeight : 0; } },
        scrollHeight: { get(this: HTMLElement) { return rows(this).length * 100; } },
        scrollTop: {
            get(this: HTMLElement) {
                return clamp(this, positions.get(this) ?? 0);
            },
            set(this: HTMLElement, top: number) { positions.set(this, clamp(this, top)); },
        },
        getBoundingClientRect: {
            value(this: HTMLElement) {
                const owner = this.closest<HTMLElement>('[role="region"]');
                const index = owner ? rows(owner).indexOf(this) : -1;
                return index < 0 ? new view.DOMRect(0, 0, 240, viewportHeight)
                    : new view.DOMRect(0, index * 100 - (owner?.scrollTop ?? 0), 240, 100);
            },
        },
    });
    const observers = new Set<Observer>();
    class Observer {
        readonly elements = new Set<Element>();
        constructor(readonly callback: (entries: { target: Element }[]) => void) { observers.add(this); }
        observe(node: Element) { this.elements.add(node); }
        unobserve(node: Element) { this.elements.delete(node); }
        disconnect() { observers.delete(this); }
    }
    const globals = {
        React,
        window: view,
        document: view.document,
        Element: view.Element,
        HTMLElement: view.HTMLElement,
        MutationObserver: view.MutationObserver,
        ResizeObserver: Observer,
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const host = view.document.querySelector('main')!;
    const root = createRoot(host);
    const items = Array.from({ length: 6 }, (_, id) => ({ id: String(id), description: `Activity ${id}` }));
    const cancelled: number[] = [];
    const loadCalls: string[] = [];
    const makeEdge = (edge: string) => ({
        available: true, pending: false, complete: false,
        load: async () => { loadCalls.push(edge); return true; },
        retry: async () => {},
    });
    const edges: frontend.scroll.feed.Edges = { start: makeEdge('newer'), end: makeEdge('older') };
    const render = async ({ target, active = true, short = false, project = 'alpha', newestFirst = true,
        entries = short ? items.slice(0, 1) : items, edgePorts = short ? edges : undefined }: {
        target?: frontend.scroll.feed.Target;
        active?: boolean;
        short?: boolean;
        project?: string;
        newestFirst?: boolean;
        entries?: typeof items;
        edgePorts?: frontend.scroll.feed.Edges;
    } = {}) => {
        await act(async () => {
            root.render(
                <>
                    <frontend.surface.Scope active={active}>
                        <ProjectActivity
                            project={project}
                            newestFirst={newestFirst}
                            activity={{ items: entries, target, edges: edgePorts,
                                onTargetCancel: intent => cancelled.push(intent.revision) }}
                        />
                    </frontend.surface.Scope>
                    <ProjectActivity project="beta" activity={{ items }} />
                </>,
            );
        });
        await advance();
    };
    async function advance() {
        await act(async () => {
            const ready = [...frames.values()];
            frames.clear();
            for (const frame of ready) frame(0);
        });
    }

    try {
        await render({ target: { id: '3', revision: 1, found: false, pending: true } });
        const [alpha, beta] = host.querySelectorAll<HTMLElement>('[role="region"]');
        assert.ok(alpha && beta);
        await render({ target: { id: '3', revision: 1, found: true, pending: false } });
        assert.equal(alpha.scrollTop, 230);
        assert.equal(alpha.querySelector('[aria-current="true"]')?.getAttribute('data-activity-id'), '3');
        assert.equal(beta.scrollTop, 0);
        assert.equal(beta.querySelector('[aria-current]'), null);

        await render({ target: { id: '0', revision: 2, found: false, pending: true } });
        await act(async () => {
            alpha.dispatchEvent(new view.WheelEvent('wheel', { deltaY: 100 }));
            view.dispatchEvent(new view.Event('blur'));
        });
        await render({ target: { id: '0', revision: 2, found: true, pending: false } });
        assert.deepEqual(cancelled, [2]);
        assert.equal(alpha.scrollTop, 230);
        assert.equal(alpha.querySelector('[aria-current]'), null);

        await render({ target: { id: null, revision: 3, found: false, pending: false } });
        assert.equal(alpha.scrollTop, 0);
        await render({ active: false, short: true });
        assert.deepEqual(loadCalls, []);
        await render({ short: true });
        await advance();
        assert.deepEqual(loadCalls, ['newer', 'older']);

        const unconfirmed = { ...makeEdge('blocked'), available: false };
        const historical = {
            project: 'history', newestFirst: false, edgePorts: { start: unconfirmed, end: unconfirmed },
        };
        await render(historical);
        const longer = [...items, { id: '6', description: 'Activity 6' }];
        await render({ ...historical, entries: longer });
        assert.equal(alpha.scrollTop, 360);

        await render({
            project: 'live',
            newestFirst: false,
            entries: longer,
            edgePorts: { start: unconfirmed, end: { ...unconfirmed, complete: true } },
        });
        assert.equal(alpha.scrollTop, 460);
        viewportHeight = 180;
        for (const observer of observers) {
            if (observer.elements.has(alpha)) observer.callback([{ target: alpha }]);
        }
        await advance();
        assert.equal(alpha.scrollTop, 520);
    } finally {
        await act(async () => { root.unmount(); });
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        view.close();
    }
});
