import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCollapseOptions, type Controller } from '../../../src/core/Collapse/Collapse';

test('controlled input and controller expose the same settings to the single collapse executor', () => {
    const settings = { open: false, keepMounted: true, fade: true };
    const door: Controller = {
        open: false,
        settings,
        show() { throw new Error('resolution must not issue commands'); },
        hide() { throw new Error('resolution must not issue commands'); },
        toggle() { throw new Error('resolution must not issue commands'); },
    };
    assert.equal(resolveCollapseOptions(settings), settings);
    assert.equal(resolveCollapseOptions(door), settings);
    assert.equal(resolveCollapseOptions(), undefined);
});
