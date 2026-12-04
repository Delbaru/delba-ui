import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useActionInvocation, type Options } from '../../../src/hooks/useActionInvocation';

test('an inactive action may acquire a standalone keyed command later without remounting', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    const root = createRoot(dom.window.document.getElementById('root')!);
    let action!: ReturnType<typeof useActionInvocation>;
    let finish!: () => void;
    let calls = 0;
    function Probe({ options }: { options: Options<[]> }) {
        action = useActionInvocation(options);
        return null;
    }
    try {
        await act(async () => root.render(<Probe options={{}} />));
        assert.equal(action.invoke(), undefined);
        assert.equal(action.pending, false);
        await act(async () => root.render(<Probe options={{
            admissionKey: 'save',
            action: () => {
                calls++;
                return new Promise<void>(resolve => { finish = resolve; });
            },
        }} />));
        let settlement!: ReturnType<typeof action.invoke>;
        await act(async () => {
            settlement = action.invoke();
            assert.equal(action.invoke(), undefined, 'the same command remains exclusive before a render');
        });
        assert.equal(calls, 1);
        assert.equal(action.pending, true);
        await act(async () => {
            finish();
            assert.deepEqual(await settlement, { status: 'success' });
        });
        assert.equal(action.pending, false);
    } finally {
        await act(async () => root.unmount());
        dom.window.close();
        for (const [key, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    }
});
