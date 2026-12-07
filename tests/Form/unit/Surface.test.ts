import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import type { SubmitEvent } from 'react';
import { formSurfaceEvents, usesNativeFormSubmit } from '../../../src/core/Form/Surface';
import type { Scope } from '../../../src/core/Form/Form.types';

test('native submission belongs to the exact form command and closest scope', () => {
    const dom = new JSDOM('<form data-ui-form-scope id="owner"><button type="submit"></button><div data-ui-form-scope><button type="submit" id="nested"></button></div><button type="button" id="plain"></button></form><button type="submit" form="owner" id="external"></button>');
    try {
        const document = dom.window.document;
        const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!;
        const invoke = () => undefined;
        const form = { submit: invoke } as Scope;
        const action = { pending: false, invoke };
        assert.equal(usesNativeFormSubmit(form, action, button('button')), true);
        assert.equal(usesNativeFormSubmit(form, { ...action, invoke: () => undefined }, button('button')), false);
        assert.equal(usesNativeFormSubmit(form, action, button('#nested')), false);
        assert.equal(usesNativeFormSubmit(form, action, button('#plain')), false);
        assert.equal(usesNativeFormSubmit(form, action, button('#external')), false);
        assert.equal(usesNativeFormSubmit(undefined, action, button('button')), false);
    } finally {
        dom.window.close();
    }
});

test('native onSubmit may cancel before the form admits its single managed command', () => {
    const dom = new JSDOM('<form data-ui-form-scope></form>');
    try {
        const root = dom.window.document.querySelector('form')!;
        const calls: string[] = [];
        const form = {
            ready: true,
            disabled: false,
            submit() { calls.push('submit'); },
            fieldError() { return undefined; },
        } as unknown as Scope;
        const event = {
            currentTarget: root,
            target: root,
            defaultPrevented: false,
            preventDefault(this: { defaultPrevented: boolean }) { this.defaultPrevented = true; },
        } as unknown as SubmitEvent<HTMLElement>;
        formSurfaceEvents(form, true, event => {
            calls.push('native');
            event.preventDefault();
        }).onSubmit!(event);
        assert.deepEqual(calls, ['native']);
        Object.assign(event, { defaultPrevented: false });
        formSurfaceEvents(form, true, () => { calls.push('native'); }).onSubmit!(event);
        assert.deepEqual(calls, ['native', 'native', 'submit']);
        assert.equal(event.defaultPrevented, true);
    } finally {
        dom.window.close();
    }
});
