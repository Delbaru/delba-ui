import assert from 'node:assert/strict';
import test from 'node:test';
import { LayoutStore } from '../../../src/core/WorkspaceLayout/Store';
import type { Options as LayoutOptions, Storage as LayoutStorage } from '../../../src/core/WorkspaceLayout/Types';

const options: LayoutOptions = {
    areas: {
        directory: { width: 376, minWidth: 272 },
        conversation: { minWidth: 280, grow: 1 },
        task: { width: 440, minWidth: 320, maxWidth: 760, remember: true, resize: 'left' },
    },
};

function storage(): LayoutStorage & { values: Map<string, string> } {
    const values = new Map<string, string>();
    return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
}

test('two windows and effective sessions have independent controllers and remembered widths', () => {
    const saved = storage();
    const first = new LayoutStore('chat', 'window-a', 'session-1', options);
    const second = new LayoutStore('chat', 'window-b', 'session-1', options);
    first.restore(saved);
    second.restore(saved);
    first.setContainerWidth(1800);
    first.setWidth('task', 620);
    assert.equal(first.getSnapshot().area('task').width, 620);
    assert.equal(second.getSnapshot().area('task').width, 440);
    const restored = new LayoutStore('chat', 'window-a', 'session-1', options);
    restored.restore(saved);
    restored.setContainerWidth(1800);
    assert.equal(restored.getSnapshot().area('task').width, 620);
    const otherViewer = new LayoutStore('chat', 'window-a', 'session-2', options);
    otherViewer.restore(saved);
    assert.equal(otherViewer.getSnapshot().area('task').width, 440);
    assert.equal(saved.values.size, 1);
});

test('stable actor preferences survive reload while old runtime bindings and other actors stay isolated', () => {
    const saved = storage();
    const actor = JSON.stringify(['profile-1', 'pm', null]);
    const beforeReload = new LayoutStore('chat', 'window-a', 'profile-1:revision-1', options, actor);
    beforeReload.restore(saved);
    beforeReload.setContainerWidth(1800);
    beforeReload.setWidth('task', 620);
    beforeReload.dispose();

    const afterReload = new LayoutStore('chat', 'window-a', 'profile-1:revision-0', options, actor);
    afterReload.restore(saved);
    afterReload.setContainerWidth(1800);
    assert.equal(afterReload.getSnapshot().area('task').width, 620);
    assert.equal(afterReload.storageKey, beforeReload.storageKey);

    beforeReload.setWidth('task', 700);
    assert.equal(afterReload.getSnapshot().area('task').width, 620);
    const otherActor = new LayoutStore('chat', 'window-a', 'profile-2:revision-0', options, JSON.stringify(['profile-2', 'pm', null]));
    otherActor.restore(saved);
    assert.equal(otherActor.getSnapshot().area('task').width, 440);
    assert.notEqual(otherActor.storageKey, afterReload.storageKey);

    const viewAs = new LayoutStore('chat', 'window-a', 'profile-1:view-as:revision-2', options, JSON.stringify(['profile-1', 'pm', 'member-1']));
    viewAs.restore(saved);
    assert.equal(viewAs.getSnapshot().area('task').width, 440);
    assert.equal(saved.values.size, 1);
});

test('redeclaring the same geometry does not cause a subscription loop', () => {
    const store = new LayoutStore('chat', 'main', 'viewer', options);
    let changes = 0;
    store.subscribe(() => changes++);
    const original = store.getSnapshot();
    store.configure({ ...options, areas: { ...options.areas } });
    assert.equal(store.getSnapshot(), original);
    assert.equal(changes, 0);
    store.setContainerWidth(1400);
    assert.equal(changes, 1);
    store.setContainerWidth(1400);
    assert.equal(changes, 1);
});

test('close commands never change active state and cancelled guards retain focus', async () => {
    let closes = 0;
    let focused = 0;
    const task = {
        ...options.areas.task,
        onClose: () => { closes++; },
        focusReturn: () => ({ isConnected: true, focus: () => { focused++; } }) as unknown as HTMLElement,
    };
    const store = new LayoutStore('chat', 'main', 'viewer', { ...options, areas: { ...options.areas, task } });
    await store.close('task');
    assert.equal(closes, 1);
    assert.equal(store.getSnapshot().area('task').active, true);
    assert.equal(focused, 0);
    store.configure({ ...options, areas: { ...options.areas, task: { ...task, active: false } } });
    assert.equal(store.getSnapshot().area('task').active, false);
    assert.equal(focused, 1);
});

test('a rejected close preserves the area; a later accepted controlled close follows the declared focus policy', async () => {
    let focused = 0;
    const task = {
        ...options.areas.task,
        onClose: async () => { throw new Error('guard failed'); },
        focusReturn: () => ({ isConnected: true, focus: () => { focused++; } }) as unknown as HTMLElement,
    };
    const store = new LayoutStore('chat', 'main', 'viewer', { ...options, areas: { ...options.areas, task } });
    await assert.rejects(store.close('task'), /guard failed/);
    assert.equal(store.getSnapshot().area('task').active, true);
    assert.equal(focused, 0);
    store.configure({ ...options, areas: { ...options.areas, task: { ...task, active: false } } });
    assert.equal(focused, 1);
});

test('an explicitly cancelled close does not move focus until a controlled close is accepted', async () => {
    let focused = 0;
    const task = {
        ...options.areas.task,
        onClose: () => false,
        focusReturn: () => ({ isConnected: true, focus: () => { focused++; } }) as unknown as HTMLElement,
    };
    const store = new LayoutStore('chat', 'main', 'viewer', { ...options, areas: { ...options.areas, task } });
    await store.close('task');
    assert.equal(focused, 0);
    store.configure({ ...options, areas: { ...options.areas, task: { ...task, active: false } } });
    assert.equal(focused, 1);
});

test('direct accepted closure focuses once by declared priority while viewport-only changes do not steal focus', () => {
    const focused: string[] = [];
    const target = (name: string) => () => ({ isConnected: true, focus: () => { focused.push(name); } }) as unknown as HTMLElement;
    const areas = {
        directory: { width: 376, minWidth: 272, active: { wide: true, narrow: false }, closePriority: 20, focusReturn: target('directory') },
        conversation: { minWidth: 280, grow: 1 },
        task: { ...options.areas.task, closePriority: 10, focusReturn: target('task') },
    };
    const store = new LayoutStore('chat', 'main', 'viewer', { areas });
    store.setContainerWidth(700);
    store.configure({ areas: { ...areas } });
    assert.deepEqual(focused, []);
    store.setContainerWidth(1200);
    store.configure({ areas: { ...areas, directory: { ...areas.directory, active: false }, task: { ...areas.task, active: false } } });
    assert.deepEqual(focused, ['directory']);
});

test('a controlled narrow overlay close returns focus using the same layout controller', async () => {
    let focused = 0;
    const directory = {
        width: 376,
        minWidth: 272,
        overlayBelow: 800,
        active: { wide: true, narrow: true },
        onClose: () => true,
        focusReturn: () => ({ isConnected: true, focus: () => { focused++; } }) as unknown as HTMLElement,
    };
    const config: LayoutOptions = { areas: { directory, conversation: { minWidth: 280, grow: 1 } } };
    const store = new LayoutStore('chat', 'main', 'viewer', config);
    store.setContainerWidth(700);
    await store.close('directory');
    assert.equal(focused, 0);
    store.configure({ ...config, areas: { ...config.areas, directory: { ...directory, active: { wide: true, narrow: false } } } });
    assert.equal(store.getSnapshot().area('directory').active, false);
    assert.equal(focused, 1);
});

test('container observation and viewport listeners disconnect on ref replacement and disposal', () => {
    let observes = 0;
    let disconnects = 0;
    let added = 0;
    let removed = 0;
    const observerCallbacks: Array<() => void> = [];
    const view = {
        ResizeObserver: class {
            constructor(callback: () => void) { observerCallbacks.push(callback); }
            observe() { observes++; }
            disconnect() { disconnects++; }
        },
        addEventListener: () => { added++; },
        removeEventListener: () => { removed++; },
        getComputedStyle: () => ({ getPropertyValue: () => '1px' }),
    };
    const element = (width: number) => ({ clientWidth: width, isConnected: true, ownerDocument: { defaultView: view } }) as unknown as HTMLElement;
    const store = new LayoutStore('chat', 'main', 'viewer', options);
    store.attach(element(1400));
    assert.equal(store.getSnapshot().width, 1400);
    store.attach(element(1600));
    assert.equal(store.getSnapshot().width, 1600);
    assert.equal(observes, 2);
    assert.equal(disconnects, 1);
    observerCallbacks[0]!();
    assert.equal(store.getSnapshot().width, 1600);
    store.dispose();
    assert.equal(disconnects, 2);
    assert.equal(added, removed);
    observerCallbacks[0]!();
    assert.equal(store.getSnapshot().width, 1600);
    store.resume();
    assert.equal(observes, 3);
    store.dispose();
});

test('unavailable or full storage does not reject layout changes', () => {
    const store = new LayoutStore('chat', 'main', 'viewer', options);
    store.restore({ getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('quota'); } });
    store.setContainerWidth(1800);
    store.setWidth('task', 600);
    assert.equal(store.getSnapshot().area('task').width, 600);
    store.setWidth('task', Number.NaN);
    assert.equal(store.getSnapshot().area('task').width, 600);
});

test('ref setup before StrictMode resume restores observation and later container resizes', () => {
    const callbacks = new Set<() => void>();
    const listeners = new Set<() => void>();
    let width = 1364;
    const view = {
        ResizeObserver: class {
            constructor(private callback: () => void) {}
            observe() { callbacks.add(this.callback); }
            disconnect() { callbacks.delete(this.callback); }
        },
        addEventListener: (_name: string, callback: () => void) => listeners.add(callback),
        removeEventListener: (_name: string, callback: () => void) => listeners.delete(callback),
        getComputedStyle: () => ({ getPropertyValue: () => '1px' }),
    };
    const host = { get clientWidth() { return width; }, isConnected: true, ownerDocument: { defaultView: view } } as unknown as HTMLElement;
    const store = new LayoutStore('chat', 'main', 'viewer', options);
    store.attach(host);
    store.dispose();
    // React replays callback refs before its effect setup resumes the store.
    store.attach(null);
    store.attach(host);
    assert.equal(callbacks.size, 0);
    store.resume();
    assert.equal(callbacks.size, 1);
    assert.equal(listeners.size, 1);
    width = 948;
    for (const callback of callbacks) callback();
    assert.equal(store.getSnapshot().width, 948);
    width = 760;
    for (const callback of listeners) callback();
    assert.equal(store.getSnapshot().width, 760);
    store.attach(null);
    assert.equal(callbacks.size, 0);
    assert.equal(listeners.size, 0);
    store.dispose();
    store.resume();
    assert.equal(callbacks.size, 0, 'An explicitly detached ref is not resurrected');
});

test('disposed bindings cannot mutate, persist or complete focus for a new session', async () => {
    let finish!: () => void;
    let focused = 0;
    const task = {
        ...options.areas.task,
        onClose: () => new Promise<void>(resolve => { finish = resolve; }),
        focusReturn: () => ({ isConnected: true, focus: () => { focused++; } }) as unknown as HTMLElement,
    };
    const saved = storage();
    const store = new LayoutStore('chat', 'main', 'old-viewer', { ...options, areas: { ...options.areas, task } });
    store.restore(saved);
    const closing = store.close('task');
    store.dispose();
    store.setWidth('task', 600);
    finish();
    await closing;
    assert.equal(saved.values.size, 0);
    assert.equal(focused, 0);
    assert.equal(store.getSnapshot().area('task').width, 440);
});
