import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defineNavigation, navigationField } from '../../../src/core/Navigation/Definition';
import { renderNavigationRegistry, validateNavigationRegistrations } from '../../../tools/navigation';

test('registry derives nullable ids, enum alternatives and booleans from the registered declaration', () => {
    const broadcast = defineNavigation<{
        broadcastId: string | null;
        tab: 'live' | 'history';
        settingsOpen: boolean;
    }>({
        id: 'broadcasts',
        initial: { broadcastId: null, tab: 'live', settingsOpen: false },
        url: ['broadcastId', 'tab'],
        fields: { tab: navigationField.enum(['live', 'history']) },
    });
    const output = renderNavigationRegistry([broadcast]);
    assert.match(output, /"broadcastId": string \| null;/);
    assert.match(output, /"tab": "live" \| "history";/);
    assert.match(output, /"settingsOpen": boolean;/);
    assert.equal(output, renderNavigationRegistry([broadcast]));
    assert.doesNotMatch(output, /process\.env|configs\/|node:/);
});

test('duplicate registrations are rejected before one section can shadow another', () => {
    const definition = defineNavigation({ id: 'chat', initial: { chatId: null }, url: ['chatId'] });
    assert.throws(() => validateNavigationRegistrations([definition, definition]), /Duplicate navigation id/);
});

test('empty standalone registry does not retain consumer ids from a previous preparation', () => {
    const output = renderNavigationRegistry();
    assert.doesNotMatch(output, /"chat"|"broadcasts"/);
    assert.match(output, /interface NavigationRegistry \{/);
});

test('invalid URL fields and defaults cannot create a misleading generated contract', () => {
    assert.throws(() => validateNavigationRegistrations([
        { id: 'bad', initial: { tab: 'live' }, url: ['unknown'] },
    ]), /Unknown Navigation URL field/);
    assert.throws(() => validateNavigationRegistrations([
        {
            id: 'bad', initial: { tab: 'invalid' }, url: ['tab'],
            fields: { tab: navigationField.enum(['live', 'history']) },
        },
    ]), /Invalid Navigation field/);
});
