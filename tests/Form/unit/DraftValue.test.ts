import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileDraftValue, sameDraftValue, snapshotDraftValue } from '../../../src/core/Form/DraftValue';

test('nested acknowledgement applies normalization only to untouched paths', () => {
    const sent = { title: 'draft', link: { url: '/old', text: 'old' }, removed: true };
    const current = { ...sent, link: { ...sent.link, text: 'late' } };
    const saved = { title: 'Draft', link: { url: '/normalized', text: 'old' } };
    assert.deepEqual(reconcileDraftValue<object>(current, sent, saved), {
        title: 'Draft', link: { url: '/normalized', text: 'late' },
    });
});

test('snapshot and dirty equality retain opaque File identity', () => {
    const file = new File(['old'], 'same.txt');
    const fresh = new File(['new'], 'same.txt');
    const sent = { files: [file], title: 'draft' };
    const current = { files: [file, fresh], title: 'draft' };
    const snapshot = snapshotDraftValue(current);
    assert.notEqual(snapshot.files, current.files);
    assert.equal(snapshot.files[0], file);
    assert.equal(sameDraftValue(file, fresh), false);
    const next = reconcileDraftValue(current, sent, { files: [file], title: 'Draft' });
    assert.deepEqual(next.files, [file, fresh]);
    assert.equal(next.files[1], fresh);
    assert.equal(next.title, 'Draft');
});

test('removed keys and an own undefined value remain distinct', () => {
    assert.equal(sameDraftValue({ optional: undefined }, {}), false);
    assert.deepEqual(reconcileDraftValue<object>({}, { optional: undefined }, { optional: 'server' }), {});
    const value = JSON.parse('{"__proto__":{"title":"draft"}}');
    const saved = JSON.parse('{"__proto__":{"title":"saved"}}');
    const next = reconcileDraftValue(value, value, saved);
    assert.equal(Object.getPrototypeOf(next), Object.prototype);
    assert.deepEqual(next.__proto__, { title: 'saved' });
});


test('optional property equality ignores only undefined plain properties and retains File identity', () => {
    const options = { undefinedProperties: 'ignore' } as const;
    const file = new File(['first'], 'a.txt');
    const replacement = new File(['second'], 'a.txt');
    assert.equal(sameDraftValue({ nested: { body: undefined }, file }, { nested: {}, file }, options), true);
    assert.equal(sameDraftValue({ file }, { file: replacement }, options), false);
    assert.equal(sameDraftValue([undefined], [], options), false);
    assert.equal(sameDraftValue({ nested: { body: undefined } }, { nested: {} }), false);
    const original = { nested: { body: undefined }, file };
    const copy = snapshotDraftValue(original);
    assert.ok(Object.hasOwn(copy.nested, 'body'));
    assert.equal(copy.file, file);
    assert.deepEqual(reconcileDraftValue<object>({}, { body: undefined }, { body: 'server' }), {});
});
