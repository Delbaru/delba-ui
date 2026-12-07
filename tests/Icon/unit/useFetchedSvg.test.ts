import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchSvgCached, preload, register } from '../../../src/components/Icon/useFetchedSvg';

const SVG = '<svg viewBox="0 0 24 24"><path fill="#fff" d="M0 0"/></svg>';

function stubFetch(): { calls: string[]; restore: () => void } {
    const calls: string[] = [];
    const g = globalThis as Record<string, unknown>;
    const prev = { window: g.window, fetch: g.fetch };
    g.window = {};
    g.fetch = (url: string) => {
        calls.push(url);
        return Promise.resolve(new Response(SVG));
    };
    return {
        calls,
        restore: () => {
            g.window = prev.window;
            g.fetch = prev.fetch;
        },
    };
}

test('preload на сервере (нет window) не зовёт fetch и не падает', () => {
    const g = globalThis as Record<string, unknown>;
    const prev = g.fetch;
    let called = 0;
    g.fetch = () => { called += 1; return Promise.reject(new Error('no')); };
    try {
        preload('/icons/server.svg');
        preload(null);
        preload(undefined);
    } finally {
        g.fetch = prev;
    }
    assert.equal(called, 0);
});

test('preload греет оба ключа одним запросом на ключ и не повторяет запрос', async () => {
    const stub = stubFetch();
    try {
        preload('/icons/warm.svg');
        preload('/icons/warm.svg');
        assert.deepEqual(stub.calls, ['/icons/warm.svg', '/icons/warm.svg']);
        await Promise.all([fetchSvgCached('/icons/warm.svg'), fetchSvgCached('/icons/warm.svg', true)]);
        preload('/icons/warm.svg');
        assert.equal(stub.calls.length, 2);
    } finally {
        stub.restore();
    }
});

test('inline manifest generation wins over an already pending older request', async () => {
    const g = globalThis as Record<string, unknown>;
    const previousFetch = g.fetch;
    let complete: ((response: Response) => void) | undefined;
    g.fetch = () => new Promise<Response>((resolve) => { complete = resolve; });
    try {
        const pending = fetchSvgCached('/icons/generation-race.svg');
        register({ '/icons/generation-race.svg': '<svg><path d="M1 1"/></svg>' });
        complete?.(new Response('<svg><path d="M0 0"/></svg>'));
        const parsed = await pending;
        assert.match(parsed.content, /M1 1/);
        assert.doesNotMatch(parsed.content, /M0 0/);
    } finally {
        g.fetch = previousFetch;
    }
});

test('a stale failed request does not hide a replacement inline icon', async () => {
    const g = globalThis as Record<string, unknown>;
    const previousFetch = g.fetch;
    let fail: ((error: Error) => void) | undefined;
    g.fetch = () => new Promise<Response>((_resolve, reject) => { fail = reject; });
    try {
        const pending = fetchSvgCached('/icons/generation-error.svg', true);
        register({ '/icons/generation-error.svg': SVG });
        fail?.(new Error('Old request failed'));
        assert.match((await pending).content, /--icon-fill/);
    } finally {
        g.fetch = previousFetch;
    }
});

test('preload не грузит инлайн-иконку и глотает ошибку сети', async () => {
    const stub = stubFetch();
    const g = globalThis as Record<string, unknown>;
    try {
        register({ '/icons/inline.svg': SVG });
        preload('/icons/inline.svg');
        assert.equal(stub.calls.length, 0);
        g.fetch = () => Promise.resolve(new Response('', { status: 404 }));
        preload('/icons/missing.svg');
        await new Promise((resolve) => setTimeout(resolve, 0));
    } finally {
        stub.restore();
    }
});

test('named inline and component preloads stay synchronous without network work', () => {
    const stub = stubFetch();
    try {
        register({ 'test/preload-inline': SVG, 'test/preload-component': () => null });
        preload({ name: 'test/preload-inline' });
        preload({ name: 'test/preload-component' });
        preload({ name: 'test/preload-unknown' });
        assert.deepEqual(stub.calls, []);
    } finally {
        stub.restore();
    }
});
