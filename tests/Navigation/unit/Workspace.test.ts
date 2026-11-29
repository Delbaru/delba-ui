import assert from 'node:assert/strict';
import test from 'node:test';
import { defineNavigation, navigationField, decodeNavigationSearch, encodeNavigationSearch } from '../../../src/core/Navigation/Definition';
import { createNavigationInstance, type WorkspaceNavigationOptions, type NavigationTransition } from '../../../src/core/Navigation/Store';

interface State {
    roomId: string | null;
    tab: 'live' | 'history';
    settingsOpen: boolean;
}

const definition = defineNavigation<State>({
    id: 'broadcasts',
    initial: { roomId: null, tab: 'live', settingsOpen: false },
    url: ['roomId', 'tab'],
    query: { roomId: 'room' },
    fields: { tab: navigationField.enum(['live', 'history']) },
});

function options(extra: Partial<WorkspaceNavigationOptions<State>> = {}): WorkspaceNavigationOptions<State> {
    return { definition, scope: 'main', session: 'actor:1', ...extra };
}

function deferred<Value>() {
    let resolve!: (value: Value) => void;
    const promise = new Promise<Value>(done => { resolve = done; });
    return { promise, resolve };
}

test('URL whitelists, legacy names, encoding and invalid enum values share runtime validation', () => {
    const encoded = encodeNavigationSearch(definition, { roomId: 'a & b', tab: 'history', settingsOpen: true }, 'outside=kept');
    assert.equal(new URLSearchParams(encoded).get('room'), 'a & b');
    assert.equal(new URLSearchParams(encoded).get('outside'), 'kept');
    assert.equal(new URLSearchParams(encoded).has('settingsOpen'), false);
    assert.deepEqual(decodeNavigationSearch(definition, encoded), { roomId: 'a & b', tab: 'history' });
    assert.deepEqual(decodeNavigationSearch(definition, 'room=x&room=y&tab=invalid'), { roomId: null, tab: 'live' });
    assert.equal(new URLSearchParams(encodeNavigationSearch(definition, definition.initial, encoded)).has('room'), false);
});

test('two windows have independent snapshots, guards, subscriptions and explicitly addressed commands', async () => {
    const left = createNavigationInstance(options({ scope: 'left' }));
    const right = createNavigationInstance(options({ scope: 'right' }));
    let rightNotifications = 0;
    right.subscribe(() => { rightNotifications++; });
    await left.set({ roomId: 'left-room', settingsOpen: true });
    assert.equal(left.getSnapshot().roomId, 'left-room');
    assert.equal(right.getSnapshot().roomId, null);
    assert.equal(rightNotifications, 0);
    await right.set({ tab: 'history' });
    assert.equal(left.getSnapshot().tab, 'live');
});

test('cancel preserves accepted state and URL, while a newer A→B→A intent fences late approval', async () => {
    const pending = deferred<boolean>();
    const writes: string[] = [];
    let guards = 0;
    const instance = createNavigationInstance(options({
        initial: { roomId: 'A' },
        route: { search: 'room=A&tab=live', write: search => { writes.push(search); } },
        guard: () => ++guards === 1 ? pending.promise : true,
    }));
    const toB = instance.set({ roomId: 'B' });
    await instance.set({ roomId: 'A' });
    assert.equal((await toB).status, 'superseded');
    pending.resolve(true);
    await Promise.resolve();
    assert.equal(instance.getSnapshot().roomId, 'A');
    assert.equal(writes.length, 0);
    instance.update(options({
        initial: { roomId: 'A' },
        route: { search: 'room=A&tab=live', write: search => { writes.push(search); } },
        guard: () => false,
    }));
    assert.equal((await instance.set({ roomId: 'C' })).status, 'cancelled');
    assert.equal(instance.getSnapshot().roomId, 'A');
    assert.equal(writes.length, 0);
});

test('explicit guard cancellation retires a previously deferred target', async () => {
    let available = false;
    const attemptedRooms: Array<string | null> = [];
    const writes: string[] = [];
    const instance = createNavigationInstance(options({
        initial: { roomId: 'A' },
        route: { search: 'room=A&tab=live', write: search => { writes.push(search); } },
        policy: ({ to }) => {
            attemptedRooms.push(to.roomId);
            return to.roomId === 'B' && !available ? false : {};
        },
        guard: ({ from, to }) => from.roomId === to.roomId,
    }));
    assert.equal((await instance.set({ roomId: 'B' })).status, 'cancelled');
    available = true;
    assert.equal((await instance.revalidate()).status, 'cancelled');
    assert.equal(instance.getSnapshot().roomId, 'A');
    assert.equal((await instance.revalidate()).status, 'committed');
    assert.equal(instance.getSnapshot().roomId, 'A');
    assert.deepEqual(attemptedRooms, ['B', 'B', 'A']);
    assert.deepEqual(writes, []);
});

test('rejecting an unrelated local action preserves the deferred room intent', async () => {
    let available = false;
    const instance = createNavigationInstance(options({
        initial: { roomId: 'A' },
        policy: ({ to }) => to.roomId === 'B' && !available ? false : {},
        guard: ({ to }) => !to.settingsOpen,
    }));
    await instance.set({ roomId: 'B' });
    assert.equal((await instance.set({ settingsOpen: true })).status, 'cancelled');
    available = true;
    assert.equal((await instance.revalidate()).status, 'committed');
    assert.equal(instance.getSnapshot().roomId, 'B');
    assert.equal(instance.getSnapshot().settingsOpen, false);
});

test('directory loading defers a deep link and revalidate resolves it after data arrives', async () => {
    let rooms: string[] | undefined;
    const policy = ({ to }: NavigationTransition<State>) => {
        if (!rooms) return false as const;
        return { roomId: rooms.includes(to.roomId ?? '') ? to.roomId : rooms[0] ?? null };
    };
    const instance = createNavigationInstance(options({ policy }));
    assert.equal((await instance.syncRoute('room=target&tab=history')).status, 'cancelled');
    assert.equal(instance.getSnapshot().roomId, null);
    rooms = ['first', 'target'];
    await instance.revalidate();
    assert.equal(instance.getSnapshot().roomId, 'target');
    assert.equal(instance.getSnapshot().tab, 'history');
    rooms = ['first'];
    await instance.revalidate();
    assert.equal(instance.getSnapshot().roomId, 'first');
});

test('offline local panel toggle preserves a deferred URL target until directory data arrives', async () => {
    let rooms: string[] | undefined;
    const writes: string[] = [];
    const anchored = defineNavigation<State & { messageId: string | null }>({
        ...definition,
        initial: { ...definition.initial, messageId: null },
        url: ['roomId', 'tab', 'messageId'],
        query: { roomId: 'room', messageId: 'around' },
        fields: { tab: navigationField.enum(['live', 'history']) },
    });
    const instance = createNavigationInstance({
        definition: anchored,
        scope: 'main',
        session: 'actor:1',
        route: { search: 'room=target&tab=history&around=anchor&outside=kept', write: search => { writes.push(search); } },
        policy: ({ source, patch, to }) => {
            if (!rooms) {
                const localToggle = source === 'set' && Object.keys(patch).every(key => key === 'settingsOpen');
                return localToggle ? {} : false;
            }
            return { roomId: rooms.includes(to.roomId ?? '') ? to.roomId : rooms[0] ?? null };
        },
    });
    assert.equal((await instance.syncRoute('room=target&tab=history&around=anchor&outside=kept')).status, 'cancelled');
    assert.equal((await instance.set({ settingsOpen: true })).status, 'committed');
    assert.equal(instance.getSnapshot().settingsOpen, true);
    assert.equal(instance.getSnapshot().roomId, null);
    assert.deepEqual(writes, []);
    rooms = ['first', 'target'];
    await instance.revalidate();
    assert.equal(instance.getSnapshot().roomId, 'target');
    assert.equal(instance.getSnapshot().tab, 'history');
    assert.equal(instance.getSnapshot().messageId, 'anchor');
    assert.equal(instance.getSnapshot().settingsOpen, true);
    assert.deepEqual(writes, []);
});

test('an explicit URL-field intent replaces a deferred target even when its accepted value is unchanged', async () => {
    let ready = false;
    const writes: string[] = [];
    const instance = createNavigationInstance(options({
        route: { search: 'room=target&tab=history', write: search => { writes.push(search); } },
        policy: ({ source }) => ready || source === 'set' ? {} : false,
    }));
    await instance.syncRoute('room=target&tab=history');
    await instance.set({ roomId: null });
    assert.equal(new URLSearchParams(writes.at(-1)).has('room'), false);
    ready = true;
    await instance.revalidate();
    assert.equal(instance.getSnapshot().roomId, null);
    assert.equal(instance.getSnapshot().tab, 'live');
});

test('background directory revision retains pending B, then re-authorizes it after the current dirty guard', async () => {
    const approval = deferred<boolean>();
    let allowedRooms = ['A', 'B'];
    let guardCalls = 0;
    const instance = createNavigationInstance(options({
        initial: { roomId: 'A' },
        policy: ({ to }) => ({ roomId: allowedRooms.includes(to.roomId ?? '') ? to.roomId : allowedRooms[0] ?? null }),
        guard: () => ++guardCalls === 1 ? approval.promise : true,
    }));
    const toB = instance.set({ roomId: 'B' });
    // Let the async policy settle so the first dirty guard owns the pending transition.
    await Promise.resolve();
    await Promise.resolve();
    allowedRooms = ['B', 'C'];
    const refreshed = instance.revalidate();
    assert.equal(guardCalls, 1);
    assert.equal(instance.getSnapshot().roomId, 'A');
    approval.resolve(true);
    assert.equal((await toB).status, 'committed');
    assert.equal((await refreshed).status, 'committed');
    assert.equal(instance.getSnapshot().roomId, 'B');
    assert.equal(guardCalls, 1);
});

test('rejected Back restores the accepted URL, without publishing the rejected room', async () => {
    const writes: { search: string; mode: string }[] = [];
    const instance = createNavigationInstance(options({ initial: { roomId: 'A' } }));
    await instance.set({ roomId: 'A' });
    instance.update(options({
        route: { search: 'room=B&tab=live', write: (search, mode) => { writes.push({ search, mode }); } },
        guard: () => false,
    }));
    const result = await instance.syncRoute('room=B&tab=live');
    assert.equal(result.status, 'cancelled');
    assert.equal(instance.getSnapshot().roomId, 'A');
    const [written] = writes;
    assert.ok(written);
    assert.equal(new URLSearchParams(written.search).get('room'), 'A');
    assert.equal(written.mode, 'replace');
});

test('the router echo of an unversioned rollback preserves one deferred target', async () => {
    const policies: (string | null)[] = [];
    const writes: string[] = [];
    const write = (search: string) => { writes.push(search); };
    let ready = false;
    const policy: WorkspaceNavigationOptions<State>['policy'] = ({ to }) => {
        policies.push(to.roomId);
        return to.roomId === 'B' && !ready ? false : {};
    };
    const withRoute = (search: string) => options({ policy, route: { search, write } });
    const instance = createNavigationInstance(withRoute('room=A&tab=live'));
    await instance.syncRoute('room=A&tab=live');
    instance.update(withRoute('room=B&tab=live'));
    assert.equal((await instance.syncRoute('room=B&tab=live')).status, 'cancelled');
    assert.deepEqual(writes, ['room=A&tab=live']);

    instance.update(withRoute('room=A&tab=live'));
    await instance.syncRoute('room=A&tab=live');
    assert.deepEqual(policies, ['A', 'B']);
    ready = true;
    assert.equal((await instance.revalidate()).state.roomId, 'B');
    assert.deepEqual(policies, ['A', 'B', 'B']);
});

test('an intervening URL transition invalidates an unobserved rollback echo', async () => {
    const write = () => {};
    const policy: WorkspaceNavigationOptions<State>['policy'] = ({ to }) => to.roomId === 'B' ? false : {};
    const withRoute = (search: string) => options({ policy, route: { search, write } });
    for (const next of ['route', 'set']) {
        const instance = createNavigationInstance(withRoute('room=A&tab=live'));
        await instance.syncRoute('room=A&tab=live');
        instance.update(withRoute('room=B&tab=live'));
        await instance.syncRoute('room=B&tab=live');
        if (next === 'route') {
            instance.update(withRoute('room=C&tab=history'));
            assert.equal((await instance.syncRoute('room=C&tab=history')).state.roomId, 'C');
        } else {
            assert.equal((await instance.set({ roomId: 'C' })).state.roomId, 'C');
        }
        instance.update(withRoute('room=A&tab=live'));
        assert.equal((await instance.syncRoute('room=A&tab=live')).state.roomId, 'A');
    }
});

test('Back to the already accepted A URL supersedes a pending B route before its guard answers', async () => {
    const approval = deferred<boolean>();
    const instance = createNavigationInstance(options({
        initial: { roomId: 'A' },
        guard: ({ to }) => to.roomId === 'B' ? approval.promise : true,
    }));
    await instance.syncRoute('room=A&tab=live');
    const toB = instance.syncRoute('room=B&tab=live');
    const backToA = await instance.syncRoute('room=A&tab=live');
    assert.equal(backToA.status, 'committed');
    assert.equal((await toB).status, 'superseded');
    approval.resolve(true);
    await Promise.resolve();
    assert.equal(instance.getSnapshot().roomId, 'A');
});

test('session disposal settles a pending guard and old commands never publish', async () => {
    const guard = deferred<boolean>();
    const old = createNavigationInstance(options({ guard: () => guard.promise }));
    const pending = old.set({ roomId: 'private' });
    old.dispose();
    assert.equal((await pending).status, 'superseded');
    assert.equal((await old.set({ roomId: 'late' })).status, 'superseded');
    const next = createNavigationInstance(options({ session: 'actor:2' }));
    guard.resolve(true);
    assert.equal(next.getSnapshot().roomId, null);
    assert.equal(old.getSnapshot().roomId, null);
});

test('preferences isolate window and effective session and ignore corrupt fields or quota failures', async () => {
    const values = new Map<string, string>();
    const storage = {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value); },
    };
    const preferences = { fields: ['roomId'] as const, storage };
    const left = createNavigationInstance(options({ scope: 'left', preferences }));
    await left.restore();
    await left.set({ roomId: 'saved', settingsOpen: true });
    const reloaded = createNavigationInstance(options({ scope: 'left', preferences }));
    await reloaded.restore();
    assert.equal(reloaded.getSnapshot().roomId, 'saved');
    assert.equal(reloaded.getSnapshot().settingsOpen, false);
    const otherSession = createNavigationInstance(options({ scope: 'left', session: 'actor:2', preferences }));
    await otherSession.restore();
    assert.equal(otherSession.getSnapshot().roomId, null);
    const broken = createNavigationInstance(options({ preferences: {
        fields: ['roomId'],
        storage: { getItem: () => '{bad json', setItem: () => { throw new Error('quota'); } },
    } }));
    await broken.restore();
    assert.equal((await broken.set({ roomId: 'works' })).status, 'committed');
    const explicit = createNavigationInstance(options({ scope: 'left', preferences, initial: { roomId: 'explicit' } }));
    await explicit.restore();
    assert.equal(explicit.getSnapshot().roomId, 'explicit');
});

test('runtime metadata cannot silently accept a boolean for an unknown codec or widen an enum', () => {
    assert.throws(() => defineNavigation({
        id: 'invalid', initial: { enabled: true }, url: ['enabled'],
        fields: { enabled: { kind: 'unexpected' } },
    } as never), /Invalid Navigation field metadata/);
    assert.throws(() => defineNavigation({
        id: 'invalid', initial: { tab: 'live' }, url: ['tab'],
        fields: { tab: { kind: 'enum', values: ['live', 1] } },
    } as never), /Invalid Navigation enum metadata/);
});

test('unknown fields and asynchronous stale route echoes cannot change accepted state', async () => {
    const instance = createNavigationInstance(options());
    const result = await instance.set({ secret: 'do-not-leak' } as unknown as Partial<State>);
    assert.equal(result.status, 'error');
    if (result.status === 'error') assert.doesNotMatch(String(result.error), /do-not-leak/);
    const committed = await instance.set({ roomId: 'latest' });
    assert.equal((await instance.syncRoute('room=old', committed.revision - 1)).status, 'superseded');
    assert.equal(instance.getSnapshot().roomId, 'latest');
});

test('stable effective actor preferences survive a runtime generation without reviving old commands', async () => {
    const values = new Map<string, string>();
    const preferences = {
        fields: ['roomId'] as const,
        scope: 'actor:1:member:view-as:none',
        storage: {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => { values.set(key, value); },
        },
    };
    const previous = createNavigationInstance(options({ session: 'actor:1:generation:1', preferences }));
    await previous.restore();
    await previous.set({ roomId: 'saved-room' });
    previous.dispose();
    const reloaded = createNavigationInstance(options({ session: 'actor:1:generation:2', preferences }));
    await reloaded.restore();
    assert.equal(reloaded.getSnapshot().roomId, 'saved-room');
    assert.equal((await previous.set({ roomId: 'late' })).status, 'superseded');
    assert.equal(reloaded.getSnapshot().roomId, 'saved-room');
});
