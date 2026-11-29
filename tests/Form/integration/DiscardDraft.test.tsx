import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useForm } from '../../../src/core/Form/Form';
import { SurfaceScope } from '../../../src/core/Surface';
import type { DraftStorage, FormController, FormOptions } from '../../../src/core/Form/Form.types';

type Values = { text: string; files: File[] };
type Result = { id: string };
type Submit = FormOptions<Values, Result>['submit'];

function storageFixture(raw: string | null = null, acknowledge?: DraftStorage['acknowledge']) {
    let revision = 0;
    let acceptsWrites = true;
    const listeners = new Set<() => void>();
    const retired: (() => void)[] = [];
    const writes: string[] = [];
    const storage: DraftStorage = {
        acknowledge,
        read: () => ({ raw, persisted: true, revision }),
        write(next) {
            writes.push(next);
            if (!acceptsWrites) return false;
            raw = next;
            revision++;
            for (const listener of [...listeners]) listener();
            return true;
        },
        subscribe(listener) {
            listeners.add(listener);
            retired.push(listener);
            return () => { listeners.delete(listener); };
        },
    };
    return {
        storage,
        writes,
        rejectWrites: () => { acceptsWrites = false; },
        allowWrites: () => { acceptsWrites = true; },
        raw: () => raw,
        staleNotification(next: string) {
            raw = next;
            revision++;
            for (const listener of retired) listener();
        },
    };
}

async function mountForm(submit: Submit = async () => ({ id: 'saved' }), options: {
    preset?: 'default' | 'message';
    onSuccess?: FormOptions<Values, Result>['onSuccess'];
} = {}) {
    const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost' });
    const globals = {
        window: dom.window,
        document: dom.window.document,
        HTMLElement: dom.window.HTMLElement,
        Element: dom.window.Element,
        Node: dom.window.Node,
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    for (const [key, value] of Object.entries(globals)) {
        Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
    }
    const root = createRoot(dom.window.document.getElementById('root')!);
    let closed = false;
    let current!: FormController<Values>;
    function Host({ scope, draftKey, disabled, storage }: { scope: string; draftKey: string; disabled: boolean; storage: DraftStorage }) {
        current = useForm<Values, Result>({
            scope,
            preset: options.preset ?? 'message',
            initial: { text: '', files: [] },
            draft: { key: draftKey, persist: ['text'], storage },
            disabled,
            submit,
            onSuccess: options.onSuccess,
        });
        return null;
    }
    return {
        get form() { return current; },
        async show(draftKey: string, storage: DraftStorage, disabled = false, scope = 'actor-one', active = true) {
            await act(async () => { root.render(createElement(SurfaceScope, { active, children: createElement(Host, { scope, draftKey, disabled, storage }) })); });
        },
        async close() {
            if (closed) return;
            closed = true;
            await act(async () => root.unmount());
            dom.window.close();
            for (const [key, descriptor] of previous) {
                if (descriptor) Object.defineProperty(globalThis, key, descriptor);
                else Reflect.deleteProperty(globalThis, key);
            }
        },
    };
}

test('surface suspension blocks retained submit and editing without losing Files or text', async () => {
    let sends = 0;
    const h = await mountForm(async () => { sends++; return { id: 'saved' }; });
    const draft = storageFixture();
    const file = new File(['bytes'], 'draft.txt');
    try {
        await h.show('A', draft.storage);
        await act(async () => { h.form.set('text', 'kept'); h.form.set('files', [file]); });
        const submit = h.form.submit;
        await h.show('A', draft.storage, false, 'actor-one', false);
        await act(async () => { submit(); h.form.set('text', 'hidden edit'); });
        assert.equal(sends, 0);
        assert.equal(h.form.values.text, 'kept');
        assert.equal(h.form.values.files[0], file);
        await h.show('A', draft.storage);
        assert.equal(h.form.values.text, 'kept');
        assert.equal(h.form.values.files[0], file);
    } finally { await h.close(); }
});

test('disabled current draft eviction preserves cached B Files and fences late A acknowledgement', async () => {
    let acknowledge!: (result: Result) => void;
    let finish!: (result: Result) => void;
    const pending = new Promise<Result>(resolve => { finish = resolve; });
    const harness = await mountForm((_values, settlement) => {
        acknowledge = settlement.acknowledge;
        return pending;
    });
    const a = storageFixture();
    const b = storageFixture();
    const fileA = new File(['A bytes'], 'A.txt');
    const fileB = new File(['B bytes'], 'B.txt');
    let submitted: ReturnType<FormController<Values>['submit']>;
    try {
        await harness.show('A', a.storage);
        await act(async () => {
            harness.form.set('text', 'A text');
            harness.form.set('files', [fileA]);
        });
        await act(async () => { submitted = harness.form.submit(); });
        assert.equal(typeof acknowledge, 'function');
        await harness.show('B', b.storage);
        await act(async () => {
            harness.form.set('text', 'B text');
            harness.form.set('files', [fileB]);
        });
        await harness.show('A', a.storage, true);
        await act(async () => { harness.form.discardDraft('A'); });
        assert.deepEqual(harness.form.values, { text: '', files: [] });
        assert.equal(harness.form.draftKeys.includes('A'), false);
        assert.equal(harness.form.draftKeys.includes('B'), true);
        assert.deepEqual(JSON.parse(a.raw()!), { text: '' });
        await act(async () => {
            acknowledge({ id: 'receipt-A' });
            finish({ id: 'receipt-A' });
            await submitted;
            a.staleNotification('{"text":"old A notification"}');
        });
        assert.deepEqual(harness.form.values, { text: '', files: [] });
        assert.equal(harness.form.error, undefined);
        await harness.show('B', b.storage);
        assert.equal(harness.form.values.text, 'B text');
        assert.equal(harness.form.values.files[0], fileB);
        await harness.show('A', a.storage);
        assert.deepEqual(harness.form.values, { text: '', files: [] });
        await act(async () => { harness.form.set('text', 'fresh A'); });
        assert.equal(harness.form.values.text, 'fresh A');
        assert.equal(harness.form.draftKeys.includes('A'), true);
    } finally {
        finish({ id: 'cleanup' });
        await harness.close();
    }
});

test('batched cached-key cleanup composes and an old scope controller cannot discard the new owner', async () => {
    const harness = await mountForm();
    const storage = new Map(['A', 'B', 'C', 'new'].map(key => [key, storageFixture()]));
    const fileB = new File(['preserve'], 'B.txt');
    const newOwnerFile = new File(['new owner'], 'new.txt');
    try {
        for (const key of ['A', 'B', 'C']) {
            await harness.show(key, storage.get(key)!.storage);
            await act(async () => {
                harness.form.set('files', [key === 'B' ? fileB : new File([key], `${key}.txt`)]);
            });
        }
        await harness.show('B', storage.get('B')!.storage, true);
        const oldOwner = harness.form;
        await act(async () => {
            harness.form.discardDraft('A');
            harness.form.discardDraft('C');
            harness.form.discardDraft('A');
        });
        assert.deepEqual(harness.form.draftKeys, ['B']);
        assert.equal(harness.form.values.files[0], fileB);
        await harness.show('B', storage.get('new')!.storage, false, 'actor-two');
        await act(async () => { harness.form.set('files', [newOwnerFile]); });
        const writesBefore = storage.get('new')!.writes.length;
        await act(async () => { oldOwner.discardDraft('B'); });
        assert.equal(harness.form.values.files[0], newOwnerFile);
        assert.deepEqual(harness.form.draftKeys, ['B']);
        assert.equal(storage.get('new')!.writes.length, writesBefore);
    } finally {
        await harness.close();
    }
});

test('failed durable cleanup cannot restore old text or make a re-authorized form permanently unusable', async () => {
    const harness = await mountForm();
    const a = storageFixture('{"text":"old durable A"}');
    const b = storageFixture();
    try {
        await harness.show('A', a.storage);
        assert.equal(harness.form.values.text, 'old durable A');
        a.rejectWrites();
        await harness.show('A', a.storage, true);
        await act(async () => {
            harness.form.discardDraft('A');
            a.staleNotification('{"text":"still old"}');
        });
        assert.equal(harness.form.values.text, '');
        assert.equal(harness.form.persisted, false);
        await harness.show('B', b.storage);
        await harness.show('A', a.storage);
        assert.equal(harness.form.values.text, '');
        await act(async () => { harness.form.set('text', 'new authorized A'); });
        assert.equal(harness.form.values.text, 'new authorized A');
        assert.equal(harness.form.persisted, false);
        assert.equal(harness.form.unsaved, true);
        a.allowWrites();
        await act(async () => { harness.form.set('text', 'new authorized A'); });
        assert.equal(harness.form.persisted, true);
        assert.deepEqual(JSON.parse(a.raw()!), { text: 'new authorized A' });
    } finally {
        await harness.close();
    }
});

test('late rejected submission from a discarded key cannot attach an error to a fresh admission', async () => {
    let reject!: (error: Error) => void;
    let finish!: (result: Result) => void;
    const pending = new Promise<Result>((resolve, fail) => { finish = resolve; reject = fail; });
    const harness = await mountForm(() => pending);
    const a = storageFixture();
    let submitted: ReturnType<FormController<Values>['submit']>;
    try {
        await harness.show('A', a.storage);
        await act(async () => { harness.form.set('text', 'pending A'); });
        await act(async () => { submitted = harness.form.submit(); });
        await harness.show('A', a.storage, true);
        await act(async () => { harness.form.discardDraft('A'); });
        await harness.show('A', a.storage);
        await act(async () => { harness.form.set('text', 'fresh authorized draft'); });
        await act(async () => {
            reject(new Error('old transport rejected'));
            await submitted;
        });
        assert.equal(harness.form.values.text, 'fresh authorized draft');
        assert.equal(harness.form.error, undefined);
        assert.deepEqual(JSON.parse(a.raw()!), { text: 'fresh authorized draft' });
    } finally {
        finish({ id: 'cleanup' });
        await harness.close();
    }
});

test('default preset late success cannot apply submitted values or callbacks after discard', async () => {
    let finish!: (result: Result) => void;
    const pending = new Promise<Result>(resolve => { finish = resolve; });
    let successCalls = 0;
    const harness = await mountForm(() => pending, {
        preset: 'default',
        onSuccess: () => { successCalls++; },
    });
    const storage = storageFixture();
    let submitted: ReturnType<FormController<Values>['submit']>;
    try {
        await harness.show('default-A', storage.storage);
        await act(async () => { harness.form.set('text', 'submitted default content'); });
        await act(async () => { submitted = harness.form.submit(); });
        assert.ok(submitted);
        await harness.show('default-A', storage.storage, true);
        await act(async () => { harness.form.discardDraft('default-A'); });
        await act(async () => {
            finish({ id: 'late default success' });
            await submitted;
        });
        assert.deepEqual(harness.form.values, { text: '', files: [] });
        assert.equal(harness.form.dirty, false);
        assert.equal(harness.form.error, undefined);
        assert.equal(harness.form.draftKeys.includes('default-A'), false);
        assert.equal(successCalls, 0);
        assert.deepEqual(JSON.parse(storage.raw()!), { text: '' });
    } finally {
        finish({ id: 'cleanup' });
        await harness.close();
    }
});

test('discard then unmount fences the explicit message storage acknowledgement fallback', async () => {
    let acknowledge!: (result: Result) => void;
    let finish!: (result: Result) => void;
    const pending = new Promise<Result>(resolve => { finish = resolve; });
    let adapterAcknowledgements = 0;
    const storage = storageFixture(null, () => {
        adapterAcknowledgements++;
        return true;
    });
    const harness = await mountForm((_values, settlement) => {
        acknowledge = settlement.acknowledge;
        return pending;
    });
    let submitted: ReturnType<FormController<Values>['submit']>;
    try {
        await harness.show('message-A', storage.storage);
        await act(async () => { harness.form.set('text', 'message awaiting receipt'); });
        await act(async () => { submitted = harness.form.submit(); });
        assert.equal(typeof acknowledge, 'function');
        await harness.show('message-A', storage.storage, true);
        await act(async () => { harness.form.discardDraft('message-A'); });
        const writesAfterDiscard = storage.writes.length;
        await harness.close();
        acknowledge({ id: 'late receipt after unmount' });
        finish({ id: 'late receipt after unmount' });
        await submitted;
        assert.equal(adapterAcknowledgements, 0);
        assert.equal(storage.writes.length, writesAfterDiscard);
        assert.deepEqual(JSON.parse(storage.raw()!), { text: '' });
    } finally {
        finish({ id: 'cleanup' });
        await harness.close();
    }
});
