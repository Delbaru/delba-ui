import assert from 'node:assert/strict';
import test from 'node:test';
import { EditSession } from '../../../src/core/Edit/EditSession';
import type { Options } from '../../../src/core/Edit';

function deferred() {
    let resolve!: () => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<void>((done, fail) => {
        resolve = done;
        reject = fail;
    });
    return { promise, resolve, reject };
}

test('cancel restores the entry value and does not persist', () => {
    const writes: string[] = [];
    const editor = new EditSession({
        value: 'Original',
        onCommit: async (value) => {
            writes.push(value);
        },
    });
    editor.start();
    editor.change('Unsaved');
    editor.cancel();

    assert.equal(editor.getSnapshot().value, 'Original');
    assert.equal(editor.getSnapshot().editing, false);
    assert.equal(editor.getSnapshot().dirty, false);
    assert.deepEqual(writes, []);
});

test('cancel after an external refresh displays the latest persisted value', () => {
    const options = { value: 'Original', onCommit: async () => {} };
    const editor = new EditSession(options);
    editor.start();
    editor.change('Draft');
    editor.sync({ ...options, value: 'Refreshed' });
    assert.equal(editor.getSnapshot().value, 'Draft');
    editor.cancel();
    assert.equal(editor.getSnapshot().value, 'Refreshed');
});

test('a rejected save retains the draft and permits retry without an unhandled rejection', async () => {
    const writes: string[] = [];
    const failure = { message: 'Version conflict' };
    let reject = true;
    const options: Options = {
        scope: 'task:item',
        value: 'Original',
        onCommit: async (value) => {
            writes.push(value);
            if (reject) throw failure;
        },
    };
    const editor = new EditSession(options);
    editor.start();
    editor.change('Retained');

    assert.equal(await editor.commit(), false);
    // A refreshed consumer/command callback must not replace the failed draft.
    editor.sync({ ...options });
    assert.deepEqual(editor.getSnapshot(), {
        value: 'Retained',
        editing: true,
        pending: false,
        dirty: true,
        hasError: true,
        error: failure,
    });

    reject = false;
    assert.equal(await editor.commit(), true);
    assert.equal(editor.getSnapshot().editing, false);
    assert.equal(editor.getSnapshot().hasError, false);
    assert.equal(editor.getSnapshot().value, 'Retained');
    assert.deepEqual(writes, ['Retained', 'Retained']);
});

test('Enter followed by blur shares one pending save and cannot cancel it', async () => {
    const work = deferred();
    let writes = 0;
    const editor = new EditSession({
        value: 'Original',
        onCommit: () => {
            writes += 1;
            return work.promise;
        },
    });
    editor.start();
    editor.change('Submitted');
    const first = editor.commit();
    assert.equal(editor.getSnapshot().pending, true);
    assert.equal(await editor.commit(), false);
    editor.cancel();
    editor.change('Must not replace submitted text');
    assert.equal(editor.getSnapshot().value, 'Submitted');
    work.resolve();
    assert.equal(await first, true);
    assert.equal(writes, 1);
});

test('scope reset discards the draft and ignores the previous save completion', async () => {
    const work = deferred();
    const editingChanges: boolean[] = [];
    const editor = new EditSession({
        scope: 'task-a:item',
        value: 'First',
        onCommit: () => work.promise,
    });
    editor.start();
    editor.change('Old draft');
    const saving = editor.commit();
    editor.sync({
        scope: 'task-b:item',
        value: 'Second',
        onCommit: async () => {},
        onEditingChange: (editing) => editingChanges.push(editing),
    });
    assert.equal(editor.getSnapshot().value, 'Second');
    assert.equal(editor.getSnapshot().pending, false);
    work.reject(new Error('Late failure'));
    assert.equal(await saving, false);
    assert.equal(editor.getSnapshot().hasError, false);
    assert.equal(editor.getSnapshot().editing, false);
    assert.deepEqual(editingChanges, []);
});

test('controlled drafts notify every change, restore on cancel and finish through onDone', async () => {
    let value = 'Description';
    let completed = 0;
    const options = (): Options => ({
        value,
        onChange: (next) => {
            value = next;
        },
        onDone: () => {
            completed += 1;
        },
    });
    const editor = new EditSession(options());
    editor.start();
    editor.change('Draft');
    editor.sync(options());
    assert.equal(value, 'Draft');
    editor.cancel();
    editor.sync(options());
    assert.equal(value, 'Description');
    assert.equal(completed, 0);
    editor.start();
    editor.change('Finished');
    editor.sync(options());
    assert.equal(await editor.commit(), true);
    assert.equal(value, 'Finished');
    assert.equal(completed, 1);
});

test('creation resets only after success; blank input never sends a command', async () => {
    const writes: string[] = [];
    const editor = new EditSession({
        value: '',
        trim: true,
        allowEmpty: false,
        resetOnCommit: true,
        onCommit: async (value) => {
            writes.push(value);
        },
    });
    editor.start();
    editor.change('   ');
    await editor.commit();
    assert.deepEqual(writes, []);
    editor.start();
    editor.change('  New item  ');
    await editor.commit();
    assert.deepEqual(writes, ['New item']);
    assert.equal(editor.getSnapshot().value, '');
    assert.equal(editor.getSnapshot().editing, false);
});

test('external controlled editing snapshots the value on entry, including the first entry', () => {
    let value = 'First';
    const onChange = (next: string) => {
        value = next;
    };
    const editor = new EditSession({ value, editing: false, onChange });
    value = 'Latest';
    editor.sync({ value, editing: true, onChange });
    editor.change('Changed');
    editor.sync({ value, editing: true, onChange });
    editor.cancel();
    assert.equal(value, 'Latest');
});

test('loss of edit rights prevents starting or committing a new draft', async () => {
    let writes = 0;
    const editor = new EditSession({
        value: 'Read only',
        canEdit: false,
        onCommit: async () => {
            writes += 1;
        },
    });
    editor.start();
    editor.change('Blocked');
    assert.equal(await editor.commit(), false);
    assert.equal(editor.getSnapshot().value, 'Read only');
    assert.equal(writes, 0);
});

test('a server value refreshed during saving wins over the submitted snapshot', async () => {
    const work = deferred();
    const options: Options = { value: 'Before', onCommit: () => work.promise };
    const editor = new EditSession(options);
    editor.start();
    editor.change('Submitted');
    const saving = editor.commit();
    editor.sync({ ...options, value: 'Server value' });
    work.resolve();
    assert.equal(await saving, true);
    assert.equal(editor.getSnapshot().value, 'Server value');
});

test('a falsy rejection remains an error and disposal suppresses late completion', async () => {
    const editor = new EditSession({ value: 'Before', onCommit: () => Promise.reject(null) });
    editor.start();
    editor.change('Retained');
    assert.equal(await editor.commit(), false);
    assert.equal(editor.getSnapshot().hasError, true);
    assert.equal(editor.getSnapshot().error, null);

    const work = deferred();
    editor.sync({ value: 'Before', onCommit: () => work.promise });
    const saving = editor.commit();
    let completedNotifications = 0;
    editor.subscribe(() => {
        completedNotifications += 1;
    });
    editor.dispose();
    work.resolve();
    assert.equal(await saving, false);
    assert.equal(completedNotifications, 0);
});

test('continued creation resets after Enter, keeps editing, and admits one pending commit', async () => {
    const work = deferred();
    const writes: string[] = [];
    const editor = new EditSession({
        value: '', resetOnCommit: true, continueOnEnter: true, trim: true, allowEmpty: false,
        onCommit: value => { writes.push(value); return work.promise; },
    });
    editor.start();
    editor.change(' First ');
    const saving = editor.commit('enter');
    assert.equal(await editor.commit('enter'), false);
    work.resolve();
    assert.equal(await saving, true);
    assert.equal(editor.getSnapshot().value, '');
    assert.equal(editor.getSnapshot().editing, true);
    assert.equal(editor.getSnapshot().dirty, false);
    assert.deepEqual(writes, ['First']);
    assert.equal(await editor.commit('enter'), false);
    assert.equal(editor.getSnapshot().editing, true, 'empty Enter stays ready without another write');
    assert.deepEqual(writes, ['First']);
});

test('continued creation retains failed input and blur or explicit commit still finishes', async () => {
    let reject = true;
    const editor = new EditSession({
        value: '', resetOnCommit: true, continueOnEnter: true,
        onCommit: async () => { if (reject) throw new Error('Try again'); },
    });
    editor.start();
    editor.change('Retained');
    assert.equal(await editor.commit('enter'), false);
    assert.equal(editor.getSnapshot().value, '');
    assert.equal(editor.getSnapshot().editing, true);
    const retained = editor.getSnapshot().submissions?.[0];
    assert.ok(retained);
    assert.equal(retained.status, 'failed');
    assert.equal(retained.value, 'Retained');
    editor.restoreSubmission(retained.id);
    reject = false;
    assert.equal(await editor.commit(), true);
    assert.equal(editor.getSnapshot().value, '');
    assert.equal(editor.getSnapshot().editing, false);
});

test('blur while a continued Enter save is pending does not reopen the editor after success', async () => {
    const work = deferred();
    const editor = new EditSession({
        value: '', resetOnCommit: true, continueOnEnter: true, onCommit: () => work.promise,
    });
    editor.start();
    editor.change('Created');
    const saving = editor.commit('enter');
    assert.equal(await editor.commit(), false);
    work.resolve();
    assert.equal(await saving, true);
    assert.equal(editor.getSnapshot().editing, false);
});

test('continued creation queues immutable drafts while accepting newer input and retains failed snapshots', async () => {
    const first = deferred();
    const second = deferred();
    const writes: string[] = [];
    const editor = new EditSession({
        value: '', resetOnCommit: true, continueOnEnter: true,
        onCommit: value => { writes.push(value); return writes.length === 1 ? first.promise : second.promise; },
    });
    editor.start();
    editor.change('First');
    const firstSave = editor.commit('enter');
    assert.equal(editor.getSnapshot().value, '');
    editor.change('Second');
    const secondSave = editor.commit('enter');
    assert.equal(await editor.commit('enter'), false);
    editor.change('New draft');
    assert.deepEqual(writes, ['First']);
    assert.deepEqual(editor.getSnapshot().submissions?.map(item => [item.value, item.status]), [['First', 'pending'], ['Second', 'queued']]);
    first.resolve();
    assert.equal(await firstSave, true);
    assert.deepEqual(writes, ['First', 'Second']);
    second.reject(new Error('Rejected'));
    assert.equal(await secondSave, false);
    assert.equal(editor.getSnapshot().value, 'New draft');
    const failed = editor.getSnapshot().submissions![0];
    assert.ok(failed);
    assert.equal(failed.value, 'Second');
    assert.equal(failed.status, 'failed');
    editor.restoreSubmission(failed.id);
    assert.equal(editor.getSnapshot().value, 'New draft');
    editor.change('');
    editor.restoreSubmission(failed.id);
    assert.equal(editor.getSnapshot().value, 'Second');
    assert.deepEqual(writes, ['First', 'Second'], 'restoration is not an implicit retry');
});

test('scope change discards queued creation writes and ignores late old acknowledgement', async () => {
    const work = deferred();
    const writes: string[] = [];
    const options: Options = {
        scope: 'old', value: '', resetOnCommit: true, continueOnEnter: true,
        onCommit: value => { writes.push(value); return work.promise; },
    };
    const editor = new EditSession(options);
    editor.start();
    editor.change('In flight');
    const saving = editor.commit('enter');
    editor.change('Queued');
    const queued = editor.commit('enter');
    editor.sync({ ...options, scope: 'new' });
    assert.equal(await queued, false);
    work.resolve();
    assert.equal(await saving, false);
    assert.deepEqual(writes, ['In flight']);
    assert.equal(editor.getSnapshot().submissions, undefined);
    assert.equal(editor.getSnapshot().editing, false);
});
test('lost edit rights prevent queued creation from starting another command', async () => {
    const work = deferred();
    const writes: string[] = [];
    const options: Options = {
        value: '', resetOnCommit: true, continueOnEnter: true,
        onCommit: value => { writes.push(value); return work.promise; },
    };
    const editor = new EditSession(options);
    editor.start();
    editor.change('In flight');
    const saving = editor.commit('enter');
    editor.change('Queued');
    const queued = editor.commit('enter');
    editor.sync({ ...options, canEdit: false });
    work.resolve();
    assert.equal(await saving, true);
    assert.equal(await queued, false);
    assert.deepEqual(writes, ['In flight']);
    const queuedFailure = editor.getSnapshot().submissions?.[0];
    assert.ok(queuedFailure);
    assert.equal(queuedFailure.value, 'Queued');
    assert.equal(queuedFailure.status, 'failed');
    assert.equal(editor.getSnapshot().pending, false);
});
for (const enterBeforeAck of [false, true]) {
    test(`blur creation and next Enter share one queue; next Enter ${enterBeforeAck ? 'before' : 'after'} first acknowledgement`, async () => {
        const first = deferred();
        const second = deferred();
        const writes: string[] = [];
        let active = 0;
        let maxActive = 0;
        const editor = new EditSession({
            value: '', resetOnCommit: true, continueOnEnter: true,
            onCommit: async value => {
                writes.push(value);
                active++;
                maxActive = Math.max(maxActive, active);
                try { await (value === 'Blur A' ? first.promise : second.promise); }
                finally { active--; }
            },
        });
        editor.start();
        editor.change('Blur A');
        const savingA = editor.commit();
        assert.equal(editor.getSnapshot().editing, false);
        assert.equal(editor.getSnapshot().value, '');
        editor.start();
        assert.equal(editor.getSnapshot().editing, true, 'the next draft opens while the blurred snapshot is in flight');
        editor.change('Enter B');
        let savingB: Promise<boolean> | undefined;
        if (enterBeforeAck) savingB = editor.commit('enter');
        first.resolve();
        assert.equal(await savingA, true);
        if (!enterBeforeAck) {
            assert.equal(editor.getSnapshot().value, 'Enter B', 'acknowledging a blur submission cannot erase newer typing');
            savingB = editor.commit('enter');
        }
        assert.deepEqual(writes, ['Blur A', 'Enter B']);
        assert.equal(maxActive, 1, 'blur/save and Enter never start parallel drains');
        editor.change('Newest draft');
        second.resolve();
        assert.equal(await savingB, true);
        assert.equal(editor.getSnapshot().value, 'Newest draft');
        assert.equal(editor.getSnapshot().editing, true);
        assert.deepEqual(editor.getSnapshot().submissions, []);
    });
}
