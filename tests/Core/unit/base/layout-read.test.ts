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
