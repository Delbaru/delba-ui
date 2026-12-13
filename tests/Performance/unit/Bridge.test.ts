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
    const [batch] = batches;
    assert.ok(batch);
    assert.equal(batch.observations.length, 128);
    assert.equal(batch.dropped, 12);
    bridge.dispose();
    assert.equal(beginFrontendSpan(bridge.capture, 'navigation.set'), undefined);
    await bridge.flush();
    assert.equal(batches.length, 1);
});


test('batch stays below the host byte limit even with large numeric projections',async()=>{
    const batches:FrontendObservationBatch[]=[];
    const bridge=createFrontendDebugBridge({enabled:true,send:batch=>{batches.push(batch);}})!;
    for(let i=0;i<128;i++)beginFrontendSpan(bridge.capture,'navigation.'+'a'.repeat(60))?.({
        outcome:'completed',durationMs:123.456,startedAt:1700000000000,
        metrics:{renderMs:123,baseRenderMs:456,commitCount:10,renderCount:8,networkMs:4,transferBytes:512,
            decodedBytes:1024,encodedBytes:700,cacheHits:1,cacheMisses:0,httpStatus:200,interactionMs:34,longTaskMs:5,
            longTaskCount:1,layoutShift:0.123,responseHeadersMs:12,domContentLoadedMs:30,loadEventMs:55,
            firstPaintMs:35,firstContentfulPaintMs:40,resourceCount:20,firstVisibleMs:35},
    });
    await bridge.flush();
    const [batch] = batches;
    assert.ok(batch);
    assert.ok(Buffer.byteLength(JSON.stringify(batch)) < 32768);
    assert.ok(batch.dropped > 0);
    assert.equal(batch.observations.length + batch.dropped, 128);
    bridge.dispose();
});
