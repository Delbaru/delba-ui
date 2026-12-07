import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderAsyncContent, useAsyncContent } from '../../../src/core/Async/Async';
import { asyncSourceState } from '../../../src/core/Async/State';
import type { Phase as AsyncPhase } from '../../../src/core/Async/Phase';

for (const error of [false, 0, '']) {
    for (const phase of ['waiting', 'visible', 'leaving'] satisfies AsyncPhase[]) {
        test(`a defined error wins over ${phase}, including a pending source: ${JSON.stringify(error)}`, () => {
            let called = false;
            const result = renderAsyncContent({
                ...asyncSourceState<string>({ error, loading: true }),
                phase,
            }, {
                reserveLoadingSpace: true,
                loading: 'skeleton',
                error: 'failure',
            }, () => {
                called = true;
                return 'content';
            });

            assert.equal(result.children, 'failure');
            assert.equal(result.busy, false);
            assert.equal(called, false);
        });
    }
}

test('waiting can reserve the supplied shape without a second lifecycle', () => {
    const state = { ...asyncSourceState<string>({ loading: true }), phase: 'waiting' as const };
    assert.equal(renderAsyncContent(state, { loading: 'shape' }, 'content').children, null);
    const reserved = renderAsyncContent(state, {
        loading: 'shape',
        reserveLoadingSpace: true,
    }, 'content');
    const html = renderToStaticMarkup(reserved.children);
    assert.match(html, /data-phase="waiting"/);
    assert.match(html, /shape/);
    assert.doesNotMatch(html, /content/);
    assert.equal(reserved.busy, true);
});

test('network failure retains only current data even during an unfinished exit', () => {
    const error = { status: 0 };
    const retry = () => undefined;
    const state = {
        ...asyncSourceState({ status: 'ready', data: 'current', error, refreshing: true }),
        phase: 'leaving' as const,
        retry,
    };
    const result = renderAsyncContent(state, {
        error: (snapshot) => {
            assert.equal(snapshot.error, error);
            assert.equal(snapshot.retry, retry);
            assert.equal(snapshot.refreshing, true);
            return 'offline:';
        },
    }, (data) => data);
    assert.equal(renderToStaticMarkup(result.children), 'offline:current');
    assert.equal(result.busy, true);
});

test('undefined resource data never reaches the typed child', () => {
    let called = false;
    const result = renderAsyncContent({
        ...asyncSourceState({ data: undefined, empty: true }),
        phase: 'idle',
    }, {}, () => {
        called = true;
        return 'previous';
    });
    assert.equal(called, false);
    assert.equal(renderToStaticMarkup(result.children), '');
});

for (const data of [false, 0, '', null]) {
    test(`defined ${JSON.stringify(data)} reaches the typed child and preserves native children`, () => {
        let received: unknown = undefined;
        const state = { ...asyncSourceState({ data }), phase: 'idle' as const };
        renderAsyncContent(state, {}, (value) => {
            received = value;
            return 'content';
        });
        assert.equal(received, data);

        function NativeContent() {
            return useAsyncContent({ preset: 'default', resource: { data } }, 'native content').children;
        }
        assert.match(renderToStaticMarkup(createElement(NativeContent)), /native content/);
    });
}

test('an explicit empty fallback owns the empty presentation', () => {
    let called = false;
    const result = renderAsyncContent({
        ...asyncSourceState({ data: [] as string[] }),
        phase: 'idle',
    }, { empty: 'no entries' }, () => {
        called = true;
        return 'content';
    });
    assert.equal(renderToStaticMarkup(result.children), 'no entries');
    assert.equal(called, false);
});

test('native content uses the same immediate error decision and retains retry', () => {
    const retry = () => undefined;
    function NativeContent() {
        return useAsyncContent({
            preset: 'default',
            resource: { error: 0, loading: true, retry },
            loading: 'skeleton',
            error: (error, refetch) => {
                assert.equal(error, 0);
                assert.equal(refetch, retry);
                return 'failure';
            },
        }, 'content').children;
    }
    const html = renderToStaticMarkup(createElement(NativeContent));
    assert.match(html, /role="alert"/);
    assert.match(html, /failure/);
    assert.doesNotMatch(html, /skeleton|content/);
});

for (const phase of ['waiting', 'visible', 'leaving'] satisfies AsyncPhase[]) {
    test(`ready data never waits for ${phase}`, () => {
        const result = renderAsyncContent({ ...asyncSourceState({ data: 'ready' }), phase }, {
            reserveLoadingSpace: true, loading: 'skeleton', fillLoading: true,
        }, data => data);
        const html = renderToStaticMarkup(result.children);
        assert.match(html, />ready<\/div>/);
        assert.doesNotMatch(html, /data-async-loading|skeleton/);
        assert.equal(result.busy, false);
    });
}

test('a layout skeleton may fill its flex parent without hiding ready data', () => {
    const result = renderAsyncContent({ ...asyncSourceState({ loading: true }), phase: 'visible' }, {
        reserveLoadingSpace: true, fillLoading: true, loading: 'shape',
    }, 'content');
    assert.match(renderToStaticMarkup(result.children), /<div[^>]*data-fill="true"/);
});

for (const [status, message] of [
    ['denied', 'Нет доступа.'],
    ['missing', 'Не найдено.'],
    ['expired', 'Доступ истёк.'],
    ['error', 'Не удалось загрузить.'],
] as const) {
    test(`terminal ${status} without a payload is visible instead of stale data or a skeleton`, () => {
        const retry = () => undefined;
        const state = {
            ...asyncSourceState({ status, data: 'retired', retry }),
            phase: 'leaving' as const,
        };
        const result = renderAsyncContent(state, { loading: 'skeleton', empty: 'empty' }, 'retired');
        const html = renderToStaticMarkup(result.children);
        assert.ok(html.includes(message));
        assert.match(html, /role="alert"/);
        assert.doesNotMatch(html, /retired|skeleton|empty/);
        assert.equal(result.busy, false);

        function NativeContent() {
            return useAsyncContent({
                preset: 'default',
                resource: { status, retry },
                error: (error, refetch, terminal) => {
                    assert.equal(error, undefined);
                    assert.equal(refetch, retry);
                    assert.equal(terminal, status);
                    return message;
                },
            }, 'retired').children;
        }
        assert.ok(renderToStaticMarkup(createElement(NativeContent)).includes(message));
    });
}
