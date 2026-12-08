import assert from 'node:assert/strict';
import test from 'node:test';
import { beginFrontendSpan, type FrontendDebugCapture } from '../../../src/core/Performance/Observation';
import { beginScreenOpening, observeBrowserWindow, observeNetwork } from '../../../src/core/Performance/Browser';
import { defineNavigation } from '../../../src/core/Navigation/Definition';
import { createNavigationInstance } from '../../../src/core/Navigation/Store';

function observed() {
    const values: { operation: string; result: Parameters<NonNullable<ReturnType<FrontendDebugCapture['child']>>['finish']>[0] }[] = [];
    const capture: FrontendDebugCapture = { child: operation => ({ finish: result => values.push({ operation: operation.name, result }) }) };
    return { capture, values };
}

test('disabled and throwing observer adapters are no-ops; no browser observers are created', () => {
    assert.equal(beginScreenOpening(undefined, 'task', 'cold'), undefined);
    assert.equal(observeBrowserWindow(undefined, 'task'), undefined);
    assert.equal(beginFrontendSpan({ child() { throw new Error('observer'); } }, 'test.read'), undefined);
    const finish = beginFrontendSpan({ child: () => ({ finish() { throw new Error('observer'); } }) }, 'test.read')!;
    assert.doesNotThrow(() => finish({ outcome: 'completed' }));
});

test('resource timing never equates unexposed sizes with cache hits', () => {
    const { capture, values } = observed();
    const timing = { startTime: 1, duration: 12, transferSize: 0, decodedBodySize: 0, name: 'PRIVATE_URL' };
    observeNetwork(capture, 'resource.read', timing, { status: 200 });
    observeNetwork(capture, 'resource.read', timing, { status: 200, sizesExposed: true, cache: 'hit' });
    assert.equal(values[0].result.metrics?.transferBytes, null);
    assert.equal(values[0].result.metrics?.cacheHits, null);
    assert.equal(values[0].result.coverage, 'partial');
    assert.equal(values[1].result.metrics?.transferBytes, 0);
    assert.equal(values[1].result.metrics?.cacheHits, 1);
    assert.equal(values[1].result.coverage, 'measured');
    assert.doesNotMatch(JSON.stringify(values), /PRIVATE_URL/);
});

test('screen openings record separate observed scenarios and settle once', () => {
    const { capture, values } = observed();
    const first = beginScreenOpening(capture, 'task', 'cold')!;
    first.visible();
    first.cancel();
    beginScreenOpening(capture, 'task', 'repeat')!.visible();
    assert.deepEqual(values.map(value => value.operation), ['screen.task.cold', 'screen.task.repeat']);
    assert.ok(values.every(value => typeof value.result.metrics?.interactionMs === 'number'));
});

test('canonical navigation reports committed, cancelled, error and superseded outcomes without state', async () => {
    const { capture, values } = observed();
    const definition = defineNavigation<{ room: string | null }>({ id: 'test', initial: { room: null }, url: ['room'] });
    const base = { definition, scope: 'scope', session: 'session', debug: capture };
    const navigation = createNavigationInstance(base);
    assert.equal((await navigation.set({ room: 'PRIVATE_ROOM' })).status, 'committed');
    navigation.update({ ...base, guard: () => false });
    assert.equal((await navigation.set({ room: 'PRIVATE_ROOM_2' })).status, 'cancelled');
    navigation.update({ ...base, guard: () => { throw new Error('PRIVATE_ERROR'); } });
    assert.equal((await navigation.set({ room: 'PRIVATE_ROOM_3' })).status, 'error');
    navigation.update({ ...base, guard: () => new Promise<boolean>(() => {}) });
    const pending = navigation.set({ room: 'PRIVATE_ROOM_4' });
    navigation.update(base);
    await navigation.set({ room: 'PRIVATE_ROOM_5' });
    assert.equal((await pending).status, 'superseded');
    assert.deepEqual(values.map(value => value.result.outcome).sort(), ['cancelled', 'cancelled', 'completed', 'completed', 'failed']);
    assert.doesNotMatch(JSON.stringify(values), /PRIVATE|session|scope/);
    navigation.dispose();
});
