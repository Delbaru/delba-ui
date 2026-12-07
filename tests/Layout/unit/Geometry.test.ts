import assert from 'node:assert/strict';
import test from 'node:test';
import { assertLayoutOptions, layoutKeyboardWidth, measureLayout, readLayoutPreferences } from '../../../src/core/WorkspaceLayout/Geometry';
import type { Options as LayoutOptions } from '../../../src/core/WorkspaceLayout/Types';

const chat: LayoutOptions = {
    areas: {
        directory: { width: 376, minWidth: 272 },
        conversation: { grow: 1, minWidth: 280 },
        task: { width: { wide: 440, constrained: 400 }, minWidth: 320, maxWidth: 760, resize: 'left', remember: true, priority: 10 },
    },
};

test('task widths reserve sibling minimums and the conversation receives the remaining space', () => {
    const wide = measureLayout(chat, 1600);
    assert.equal(wide.areas.directory!.width, 376);
    assert.equal(wide.areas.task!.width, 440);
    assert.equal(wide.areas.conversation!.width, 784);
    assert.equal(wide.areas.task!.maxWidth, 760);
    const constrained = measureLayout(chat, 1000);
    assert.equal(constrained.areas.task!.width, 400);
    assert.equal(constrained.areas.task!.maxWidth, 448);
    assert.equal(constrained.areas.directory!.width, 320);
    assert.equal(constrained.areas.conversation!.width, 280);
});

test('closing an area releases its width without inventing a second open flag', () => {
    const geometry = measureLayout({ ...chat, areas: { ...chat.areas, task: { ...chat.areas.task, active: false } } }, 1000);
    assert.equal(geometry.areas.task!.width, 0);
    assert.equal(geometry.areas.task!.active, false);
    assert.equal(geometry.areas.conversation!.width, 624);
});

test('explicit overlays are bounded by the container and do not reserve sibling width', () => {
    const geometry = measureLayout({
        areas: {
            directory: { width: 376, minWidth: 272, overlayBelow: 800 },
            conversation: { grow: 1, minWidth: 280 },
        },
    }, 300);
    assert.equal(geometry.narrow, true);
    assert.equal(geometry.areas.directory!.overlay, true);
    assert.equal(geometry.areas.directory!.width, 300);
    assert.equal(geometry.areas.conversation!.width, 300);
    assert.equal(geometry.fits, true);
});

test('controlled responsive presence keeps desktop directory visible and hides the closed narrow overlay', () => {
    const layout: LayoutOptions = {
        areas: {
            directory: { width: 376, minWidth: 272, active: { wide: true, narrow: false }, overlayBelow: 800 },
            conversation: { minWidth: 280, grow: 1 },
        },
    };
    assert.equal(measureLayout(layout, 1000).areas.directory!.active, true);
    const narrow = measureLayout(layout, 700);
    assert.equal(narrow.areas.directory!.active, false);
    assert.equal(narrow.areas.directory!.width, 0);
    assert.equal(narrow.areas.conversation!.width, 700);
});

test('a container smaller than the declared minimums reports overflow instead of violating them', () => {
    const geometry = measureLayout(chat, 700);
    assert.equal(geometry.fits, false);
    assert.equal(geometry.areas.directory!.width, 272);
    assert.equal(geometry.areas.conversation!.width, 280);
    assert.equal(geometry.areas.task!.width, 320);
});

test('resized preference survives temporary constraints and is restored when space returns', () => {
    assert.equal(measureLayout(chat, 1000, { task: 700 }).areas.task!.width, 448);
    assert.equal(measureLayout(chat, 1800, { task: 700 }).areas.task!.width, 700);
});

test('resizing uses the physical edge and current bounds for arrows, Shift, Home and End', () => {
    assert.equal(layoutKeyboardWidth(440, 'ArrowLeft', 320, 760, 'left'), 450);
    assert.equal(layoutKeyboardWidth(440, 'ArrowRight', 320, 760, 'left', true), 400);
    assert.equal(layoutKeyboardWidth(440, 'Home', 320, 448, 'left'), 320);
    assert.equal(layoutKeyboardWidth(440, 'End', 320, 448, 'left'), 448);
    assert.equal(layoutKeyboardWidth(440, 'ArrowUp', 320, 760, 'left'), null);
});

test('only finite remembered widths are read; malformed storage and unrelated data are ignored', () => {
    assert.deepEqual({ ...readLayoutPreferences('{"task":550,"directory":500,"open":true}', chat) }, { task: 550 });
    for (const input of ['{', '[]', 'null', '{"task":"550"}', '{"task":-1}', '{"task":1e100}', ' '.repeat(16385)]) {
        assert.deepEqual({ ...readLayoutPreferences(input, chat) }, {});
    }
});

test('author mistakes cannot inject root fields or invalid bounds into the controller', () => {
    assert.throws(() => assertLayoutOptions({ areas: { width: { width: 1 } } }), /area name/);
    assert.throws(() => assertLayoutOptions({ areas: { pane: { width: Number.NaN } } }), /finite/);
    assert.throws(() => assertLayoutOptions({ areas: { pane: { minWidth: 400, maxWidth: 300 } } }), /maxWidth/);
    assert.throws(() => assertLayoutOptions({ areas: {}, breakpoints: { narrow: 900, constrained: 800 } }), /breakpoint/);
});
