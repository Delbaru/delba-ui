import assert from 'node:assert/strict';
import test from 'node:test';
import { beginFrontendSpan, type FrontendDebugCapture } from '../../../src/core/Performance/Observation';
import { beginScreenOpening, observeBrowserWindow, observeNetwork, uniqueResourceTiming, observeDocumentNavigation } from '../../../src/core/Performance/Browser';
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
    const [partial, measured] = values;
    assert.equal(values.length, 2);
    assert.ok(partial);
    assert.ok(measured);
    assert.equal(partial.result.metrics?.transferBytes, null);
    assert.equal(partial.result.metrics?.cacheHits, null);
    assert.equal(partial.result.coverage, 'partial');
    assert.equal(measured.result.metrics?.transferBytes, 0);
    assert.equal(measured.result.metrics?.cacheHits, 1);
    assert.equal(measured.result.coverage, 'measured');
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

test('unique resource timing rejects ambiguous and out-of-window entries', () => {
    const entry = { initiatorType: 'fetch', startTime: 10, responseEnd: 20 } as PerformanceResourceTiming;
    assert.equal(uniqueResourceTiming([entry], 9, 21), entry);
    assert.equal(uniqueResourceTiming([entry, {...entry}], 9, 21), undefined);
    assert.equal(uniqueResourceTiming([entry], 11, 21), undefined);
    assert.equal(uniqueResourceTiming([entry], 9, 19), undefined);
    assert.equal(uniqueResourceTiming([{...entry,initiatorType:'img'}], 9, 21), undefined);
});
test('document loading observes real milestones; missing paint and unfinished load remain unknown', () => {
    const {capture,values}=observed();
    observeDocumentNavigation(capture,'crm-window',{startTime:0,duration:0,responseStart:5,domContentLoadedEventEnd:20,loadEventEnd:0,type:'navigate'},[{name:'first-paint',startTime:15}]);
    const [navigation] = values;
    assert.equal(values.length, 1);
    assert.ok(navigation);
    assert.equal(navigation.operation, 'document.crm-window.navigate');
    assert.equal(navigation.result.durationMs, null);
    assert.equal(navigation.result.metrics?.responseHeadersMs, 5);
    assert.equal(navigation.result.metrics?.firstPaintMs, 15);
    assert.equal(navigation.result.metrics?.firstContentfulPaintMs, null);
    assert.equal(navigation.result.metrics?.loadEventMs, null);
});
