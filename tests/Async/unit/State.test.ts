import test from 'node:test';
import assert from 'node:assert/strict';
import { asyncSourceState, asyncResourcesState, isAsyncEmpty } from '../../../src/core/Async/State';
import { syncAsyncPhase, completeAsyncPhase } from '../../../src/core/Async/Phase';

test('loading authority masks data from a retired argument', () => {
    const state = asyncSourceState({ status: 'loading', data: ['old'] });
    assert.equal(state.data, undefined);
    assert.equal(state.pending, true);
});

test('canonical Resource authority wins over loading flags and aggregates required reads', async () => {
    const ready = { status: 'ready' as const, ready: true, data: [], empty: true };
    const denied = { status: 'denied' as const, data: ['private'], loading: true, error: { category: 'denied' } };
    assert.equal(asyncSourceState(denied).data, undefined);
    assert.equal(asyncSourceState(denied).pending, false);
    assert.equal(asyncSourceState({ status: 'disabled', data: ['private'] }).disabled, true);
    const workspace = asyncResourcesState({ room: { status: 'ready', data: { id: 'room' } }, messages: ready });
    assert.equal(workspace.ready, true);
    assert.equal(workspace.empty, false, 'An empty message list is a valid conversation');
    let retries = 0;
    const group = asyncResourcesState({ room: denied, messages: { status: 'error', error: 'offline', retry: () => { retries++; } } });
    assert.equal(group.data, undefined);
    assert.ok(group.retry);
    await group.retry();
    assert.equal(retries, 1);
    const unselected = asyncResourcesState({ room: { status: 'disabled' }, messages: denied });
    assert.equal(unselected.status, 'disabled');
    assert.equal(unselected.error, undefined);
    assert.equal(unselected.retry, undefined);
});

test('background refresh retains confirmed data and network failures retain current data only', () => {
    assert.equal(asyncSourceState({ data: ['current'], loading: true }).pending, false);
    assert.equal(asyncSourceState({ status: 'ready', data: ['current'], error: { category: 'transport' } }).keepCurrent, true);
    assert.equal(asyncSourceState({ data: ['current'], error: { status: 403 } }).keepCurrent, false);
    assert.equal(asyncSourceState({ data: undefined, error: { status: 0 } }).keepCurrent, false);
});

test('empty distinguishes lists from valid false and zero', () => {
    assert.equal(isAsyncEmpty({ items: [] }), true);
    assert.equal(isAsyncEmpty([]), true);
    assert.equal(isAsyncEmpty(false), false);
    assert.equal(isAsyncEmpty(0), false);
    assert.equal(isAsyncEmpty({ items: null }), false);
});

test('loading phase reverses and reduced motion releases immediately', () => {
    assert.equal(syncAsyncPhase('idle', true, false), 'waiting');
    assert.equal(syncAsyncPhase('waiting', false, false), 'idle');
    assert.equal(completeAsyncPhase('waiting'), 'visible');
    assert.equal(syncAsyncPhase('visible', false, false), 'leaving');
    assert.equal(syncAsyncPhase('leaving', true, false), 'visible');
    assert.equal(completeAsyncPhase('leaving'), 'idle');
    assert.equal(syncAsyncPhase('leaving', false, true), 'idle');
});

test('explicit empty is a completed result, but never falls back to stale data', () => {
    const empty = asyncSourceState({ data: undefined, empty: true });
    assert.equal(empty.data, undefined);
    assert.equal(empty.pending, false);
    assert.equal(empty.empty, true);
    assert.equal(asyncSourceState({ data: undefined, empty: true, loading: true }).pending, true);
});


test('falsey non-null errors are completed failures rather than perpetual loading', () => {
    for (const error of ['', 0, false]) {
        const state = asyncSourceState({ error });
        assert.equal(state.error, error);
        assert.equal(state.hasError, true);
        assert.equal(state.pending, false);
        assert.equal(state.empty, true);
    }
});

test('only null and undefined mean no error; object errors preserve identity', () => {
    for (const error of [null, undefined]) {
        const state = asyncSourceState({ data: ['current'], error });
        assert.equal(state.hasError, false);
        assert.equal(state.error, error);
    }
    const error = { status: 0, detail: 'offline' };
    const state = asyncSourceState({ status: 'ready', data: ['current'], error });
    assert.equal(state.error, error);
    assert.equal(state.hasError, true);
    assert.equal(state.keepCurrent, true);
});

test('explicit terminal status does not require an error payload, even in a required set', async () => {
    for (const status of ['denied', 'missing', 'expired', 'error'] as const) {
        let retries = 0;
        const source = { status, data: 'retired', loading: true, retry: () => { retries++; } };
        const single = asyncSourceState(source);
        const group = asyncResourcesState({
            source,
            other: { status: 'ready', data: 'current', error: 'refresh warning' },
            pending: { status: 'loading' },
        });
        for (const state of [single, group]) {
            assert.equal(state.status, status);
            assert.equal(state.hasError, true);
            assert.equal(state.error, undefined);
            assert.equal(state.pending, false);
            assert.equal(state.ready, false);
            assert.equal(state.keepCurrent, false);
            assert.equal(state.data, undefined);
        }
        await group.retry?.();
        assert.equal(retries, 1);
        const disabled = asyncResourcesState({ source, selection: { status: 'disabled' } });
        assert.equal(disabled.status, 'disabled');
        assert.equal(disabled.hasError, false);
        assert.equal(disabled.retry, undefined);
    }
});
