import assert from 'node:assert/strict';
import test from 'node:test';
import { scheduleLayoutRead } from '../../../../src/core/base/layout-read';

function fixture() {
    const frames = new Map<number, FrameRequestCallback>();
    let serial = 0;
    const document = { defaultView: {
        requestAnimationFrame(callback: FrameRequestCallback) { frames.set(++serial, callback); return serial; },
        cancelAnimationFrame(id: number) { frames.delete(id); },
    } } as unknown as Document;
    return {
        document,
        frames,
        flush() {
            const queued = [...frames.values()];
            frames.clear();
            queued.forEach(callback => callback(0));
        },
    };
}

test('layout reads precede all publications; cancelled work and other documents stay isolated', () => {
    const first = fixture(), second = fixture();
    const events: string[] = [];
    scheduleLayoutRead(first.document, () => { events.push('read A'); return () => { events.push('write A'); }; });
    const cancel = scheduleLayoutRead(first.document, () => { events.push('cancelled'); });
    scheduleLayoutRead(first.document, () => { events.push('read B'); return () => { events.push('write B'); }; });
    scheduleLayoutRead(second.document, () => { events.push('read C'); });
    cancel();
    assert.equal(first.frames.size, 1);
    assert.equal(second.frames.size, 1);
    assert.deepEqual([...events], []);
    first.flush();
    assert.deepEqual([...events], ['read A', 'read B', 'write A', 'write B']);
    second.flush();
    assert.deepEqual([...events], ['read A', 'read B', 'write A', 'write B', 'read C']);
    const last = scheduleLayoutRead(first.document, () => { events.push('late'); });
    last();
    assert.equal(first.frames.size, 0);
});

test('textarea resets are batched before reads and cancelled resets never run', () => {
    const { document, flush } = fixture();
    const events: string[] = [];
    let first = 12, second = 30;
    scheduleLayoutRead(document, () => {
        assert.equal(second, 0);
        events.push('measure A');
        return () => { first = 18; events.push('height A'); };
    }, () => { first = 0; events.push('reset A'); });
    scheduleLayoutRead(document, () => {
        assert.equal(first, 0);
        events.push('measure B');
        return () => { second = 40; events.push('height B'); };
    }, () => { second = 0; events.push('reset B'); });
    const cancel = scheduleLayoutRead(document, () => { throw Error('cancelled read'); },
        () => { throw Error('cancelled reset'); });
    cancel();
    flush();
    assert.deepEqual(events, ['reset A', 'reset B', 'measure A', 'measure B', 'height A', 'height B']);
    assert.deepEqual([first, second], [18, 40]);
});
