import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { register, useFetchedSvg } from '../../../src/components/Icon/useFetchedSvg';

test('the SSR registry hydrates the same glyph and switches source without stale markup or fetch', async () => {
    register({
        '/icons/test/hydration-first.svg': '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>',
        '/icons/test/hydration-second.svg': '<svg viewBox="0 0 32 16"><path d="M2 2"/></svg>',
    });

    function Glyph({ url }: { url: string }) {
        const svg = useFetchedSvg(url);
        return createElement('svg', {
            viewBox: svg.viewBox,
            dangerouslySetInnerHTML: { __html: svg.content ?? '' },
        });
    }

    const first = createElement(Glyph, { url: '/icons/test/hydration-first.svg' });
    const server = renderToString(first);
    assert.match(server, /M1 1/);

    const dom = new JSDOM(`<div id="root">${server}</div>`);
    let fetches = 0;
    const globals = {
        window: dom.window,
        document: dom.window.document,
        IS_REACT_ACT_ENVIRONMENT: true,
        fetch: () => { fetches += 1; return Promise.reject(new Error('Unexpected registry fetch')); },
    };
    const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }

    const host = dom.window.document.getElementById('root')!;
    const initialMarkup = host.innerHTML;
    const errors: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
        await act(async () => { root = hydrateRoot(host, first, { onRecoverableError: error => errors.push(error) }); });
        assert.deepEqual(errors, []);
        assert.equal(host.innerHTML, initialMarkup);

        await act(async () => { root!.render(createElement(Glyph, { url: '/icons/test/hydration-second.svg' })); });
        assert.match(host.innerHTML, /M2 2/);
        assert.match(host.innerHTML, /viewBox="0 0 32 16"/);
        assert.doesNotMatch(host.innerHTML, /M1 1/);
        assert.equal(fetches, 0);
    } finally {
        await act(async () => root?.unmount());
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
        dom.window.close();
    }
});
