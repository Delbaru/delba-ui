import assert from 'node:assert/strict';
import test from 'node:test';
import { createActionAdmission } from '../../../src/hooks/ActionAdmission';

test('independent provider pools never share tickets or pending notifications', () => {
  const first = createActionAdmission();
  const second = createActionAdmission();
  let notifications = 0;
  second.subscribeKey('same-scope-and-key', () => { notifications++; });
  const releaseFirst = first.acquire('same-scope-and-key')!;
  assert.equal(second.pending('same-scope-and-key'), false);
  assert.equal(notifications, 0);
  const releaseSecond = second.acquire('same-scope-and-key')!;
  releaseFirst();
  assert.equal(second.pending('same-scope-and-key'), true);
  releaseSecond();
  assert.equal(notifications, 2);
});

test('two surfaces share admission, unrelated scopes do not', () => {
  const admission = createActionAdmission();
  const release = admission.acquire('owner-a/room-a')!;
  assert.equal(admission.pending('owner-a/room-a'), true);
  assert.equal(admission.acquire('owner-a/room-a'), undefined);
  const other = admission.acquire('owner-b/room-a')!;
  release();
  assert.equal(admission.pending('owner-a/room-a'), false);
  assert.equal(admission.pending('owner-b/room-a'), true);
  other();
});

test('old settlement cannot release a newer ticket; subscriptions clean up', () => {
  const admission = createActionAdmission();
  let notifications = 0;
  const unsubscribe = admission.subscribe(() => { notifications++; });
  const first = admission.acquire('same')!;
  first();
  const second = admission.acquire('same')!;
  first();
  assert.equal(admission.pending('same'), true);
  assert.equal(notifications, 3);
  unsubscribe();
  second();
  assert.equal(notifications, 3);
  assert.equal(admission.pending('same'), false);
});


test('scoped subscribers observe only their own tickets and unsubscribe independently', () => {
  const admission = createActionAdmission();
  let a = 0;
  let b = 0;
  const stop = admission.subscribeKey('a', () => { a++; });
  const stopB = admission.subscribeKey('b', () => { b++; });
  const release = admission.acquire('a')!;
  assert.deepEqual([a, b], [1, 0]);
  release();
  assert.deepEqual([a, b], [2, 0]);
  stop();
  const next = admission.acquire('b')!;
  assert.deepEqual([a, b], [2, 1]);
  stopB();
  next();
  assert.deepEqual([a, b], [2, 1]);
});
