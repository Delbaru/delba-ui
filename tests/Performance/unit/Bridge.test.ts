import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrontendDebugBridge, type FrontendObservationBatch } from '../../../src/core/Performance/Bridge';
import { beginFrontendSpan } from '../../../src/core/Performance/Observation';

test('bridge sends bounded batches only when explicitly flushed and disposes scope', async () => {
    const batches: FrontendObservationBatch[] = [];
    assert.equal(createFrontendDebugBridge({ enabled: false, send() { assert.fail(); } }), undefined);
    const bridge = createFrontendDebugBridge({ enabled: true, send: batch => { batches.push(batch); } })!;
    for (let index = 0; index < 140; index++) beginFrontendSpan(bridge.capture, 'navigation.set')?.({ outcome: 'completed', durationMs: index });
    assert.equal(batches.length, 0);
    await bridge.flush();
    assert.equal(batches[0].observations.length, 128);
    assert.equal(batches[0].dropped, 12);
    bridge.dispose();
    assert.equal(beginFrontendSpan(bridge.capture, 'navigation.set'), undefined);
    await bridge.flush();
    assert.equal(batches.length, 1);
});
