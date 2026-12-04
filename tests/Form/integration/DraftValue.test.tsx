import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useForm } from '../../../src/core/Form';
import { useDraft } from '../../../src/core/Form/useDraft';
import { useActionInvocation } from '../../../src/hooks/useActionInvocation';
import { NavigationGuardScope, useNavigationAttempt, useNavigationGuard } from '../../../src/core/Navigation/Guard';

test('draft snapshots preserve nested late edits and distinguish new File objects', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const file = new File(['first'], 'a.txt');
    const replacement = new File(['second'], 'a.txt');
    const initial = { title: 'old', nested: { slug: '', caption: 'old' }, file };
    let draft!: ReturnType<typeof useDraft<typeof initial>>;
    function Probe() {
        draft = useDraft(initial, { baseline: initial });
        return null;
    }
    const root = createRoot(document.getElementById('root')!);
    try {
        await act(async () => root.render(<Probe />));
        const submitted = draft.snapshot();
        await act(async () => draft.setValue(current => ({ ...current, nested: { ...current.nested, caption: 'late' }, file: replacement })));
        await act(async () => draft.commit(submitted, { ...submitted, title: 'Old', nested: { ...submitted.nested, slug: 'generated' } }));
        assert.deepEqual(draft.value.nested, { slug: 'generated', caption: 'late' });
        assert.equal(draft.value.file, replacement);
        assert.equal(draft.baseline?.file, file);
        assert.equal(draft.dirty, true);
        await act(async () => draft.commit(draft.snapshot()));
        assert.equal(draft.dirty, false);
    } finally {
        await act(async () => root.unmount());
        Object.assign(globalThis, { window: previousWindow, document: previousDocument });
        dom.window.close();
    }
});

test('parallel row commands both settle and pending lasts through the last command', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const settle = new Map<number, () => void>();
    const completed: number[] = [];
    let action!: ReturnType<typeof useActionInvocation<[number]>>;
    function Probe() {
        action = useActionInvocation<[number]>({ concurrency: 'parallel', action: async key => {
            await new Promise<void>(resolve => settle.set(key, resolve));
            completed.push(key);
        } });
        return null;
    }
    const root = createRoot(document.getElementById('root')!);
    try {
        await act(async () => root.render(<Probe />));
        let first!: ReturnType<typeof action.invoke>;
        let second!: ReturnType<typeof action.invoke>;
        await act(async () => { first = action.invoke(1); second = action.invoke(2); });
        assert.equal(action.pending, true);
        await act(async () => { settle.get(2)!(); await second; });
        assert.deepEqual(completed, [2]);
        assert.equal(action.pending, true);
        await act(async () => { settle.get(1)!(); await first; });
        assert.deepEqual(completed, [2, 1]);
        assert.equal(action.pending, false);
    } finally {
        await act(async () => root.unmount());
        Object.assign(globalThis, { window: previousWindow, document: previousDocument });
        dom.window.close();
    }
});

test('host navigation asks the mounted dirty editor and cancellation prevents departure', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
    let guard!: ReturnType<typeof useNavigationGuard>;
    let attempt!: ReturnType<typeof useNavigationAttempt>;
    let departures = 0;
    function Probe() {
        guard = useNavigationGuard(true);
        attempt = useNavigationAttempt();
        return null;
    }
    const root = createRoot(document.getElementById('root')!);
    try {
        await act(async () => root.render(<NavigationGuardScope><Probe /></NavigationGuardScope>));
        await act(async () => attempt(() => departures++));
        assert.equal(guard.asking, true);
        await act(async () => guard.cancel());
        assert.equal(departures, 0);
        await act(async () => attempt(() => departures++));
        await act(async () => guard.confirm());
        assert.equal(departures, 1);
        assert.equal(guard.asking, false);
    } finally {
        await act(async () => root.unmount());
        Object.assign(globalThis, { window: previousWindow, document: previousDocument });
        dom.window.close();
    }
});


test('clearing validation preserves the exact draft values and File identity', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const file = new File(['first'], 'a.txt');
    type Values = { name: string; file: File };
    let form!: ReturnType<typeof useForm<Values, void>>;
    function Probe() {
        form = useForm<Values, void>({ scope: 'contact', preset: 'default', initial: { name: '', file },
            validate: value => value.name ? {} : { name: 'Required' }, submit: () => undefined });
        return null;
    }
    const root = createRoot(document.getElementById('root')!);
    try {
        await act(async () => root.render(<Probe />));
        assert.equal(form.fieldError('name'), undefined);
        await act(async () => { await form.submit(); });
        assert.equal(form.fieldError('name'), 'Required');
        const values = form.values;
        await act(async () => form.clearErrors());
        assert.equal(form.fieldError('name'), undefined);
        assert.equal(form.values, values);
        assert.equal(form.values.file, file);
    } finally {
        await act(async () => root.unmount());
        Object.assign(globalThis, { window: previousWindow, document: previousDocument });
        dom.window.close();
    }
});
