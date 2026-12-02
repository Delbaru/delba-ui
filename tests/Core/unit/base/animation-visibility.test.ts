import assert from 'node:assert/strict';
import test from 'node:test';
import { observeAnimationVisibility } from '../../../../src/core/base/animation-visibility';

test('visibility observes the node realm, combines document state and removes all listeners', () => {
    let intersect: IntersectionObserverCallback | undefined;
    let disconnected = false;
    const handlers = new Map<string, () => void>();
    const doc = {
        hidden: false,
        defaultView: {
            IntersectionObserver: class {
                constructor(callback: IntersectionObserverCallback) { intersect = callback; }
                observe() {}
                unobserve() {}
                disconnect() { disconnected = true; }
            },
        },
        addEventListener(name: string, callback: () => void) { handlers.set(name, callback); },
        removeEventListener(name: string) { handlers.delete(name); },
    };
    const node = { ownerDocument: doc } as unknown as Element;
    const values: boolean[] = [];
    const stop = observeAnimationVisibility(node, value => values.push(value), '0px');
    assert.deepEqual(values, [false]);
    intersect?.([{ target: node, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    assert.equal(values.at(-1), true);
    doc.hidden = true;
    handlers.get('visibilitychange')?.();
    assert.equal(values.at(-1), false);
    doc.hidden = false;
    handlers.get('visibilitychange')?.();
    assert.equal(values.at(-1), true);
    stop();
    assert.equal(disconnected, true);
    assert.equal(handlers.size, 0);
});

test('implicit margins batch CSS reads; identical margins share the realm observer', () => {
    const frames = new Map<number, FrameRequestCallback>();
    const events = new Map<string, Set<() => void>>();
    const observed = new Set<Element>();
    let serial = 0;
    let styleReads = 0;
    let created = 0;
    let callback: IntersectionObserverCallback | undefined;
    const doc = {
        hidden: false,
        defaultView: {
            requestAnimationFrame(fn: FrameRequestCallback) { frames.set(++serial, fn); return serial; },
            cancelAnimationFrame(id: number) { frames.delete(id); },
            getComputedStyle() {
                styleReads++;
                return { getPropertyValue: () => '24px' };
            },
            IntersectionObserver: class {
                constructor(fn: IntersectionObserverCallback, options: IntersectionObserverInit) {
                    created++;
                    assert.equal(options.rootMargin, '24px');
                    callback = fn;
                }
                observe(node: Element) { observed.add(node); }
                unobserve(node: Element) { observed.delete(node); }
                disconnect() { observed.clear(); }
            },
        },
        addEventListener(name: string, fn: () => void) {
            if (!events.has(name)) events.set(name, new Set());
            events.get(name)!.add(fn);
        },
        removeEventListener(name: string, fn: () => void) { events.get(name)?.delete(fn); },
    };
    const a = { ownerDocument: doc } as unknown as Element;
    const b = { ownerDocument: doc } as unknown as Element;
    const abandoned = { ownerDocument: doc } as unknown as Element;
    const va: boolean[] = [], vb: boolean[] = [];
    const stopA = observeAnimationVisibility(a, value => va.push(value));
    const stopB = observeAnimationVisibility(b, value => vb.push(value));
    const stopAbandoned = observeAnimationVisibility(abandoned, () => {});
    stopAbandoned();
    assert.equal(styleReads, 0, 'attachment does not force style resolution');
    assert.equal(frames.size, 1);
    const queued = [...frames.values()];
    frames.clear();
    queued.forEach(fn => fn(0));
    assert.equal(styleReads, 2);
    assert.equal(created, 1);
    assert.deepEqual(observed, new Set([a, b]));
    callback?.([
        { target: a, isIntersecting: true } as IntersectionObserverEntry,
        { target: b, isIntersecting: false } as IntersectionObserverEntry,
    ], {} as IntersectionObserver);
    assert.deepEqual(va, [false, true]);
    assert.deepEqual(vb, [false]);
    stopA();
    assert.deepEqual(observed, new Set([b]));
    stopB();
    assert.equal(observed.size, 0);
    assert.equal(events.get('visibilitychange')?.size, 0);
});
