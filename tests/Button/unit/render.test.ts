import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from '../../../src/components/Button';
import { TooltipScope } from '../../../src/core/Popup/TooltipScope';

const scoped = { popup: { preset: 'tooltip' as const, scoped: true, text: 'Save help' } };

test('ordinary native titles remain independent of tooltip scope', () => {
    const html = renderToStaticMarkup(
        createElement(Button, { title: 'Save help', font: 'body' }, 'Save'),
    );
    assert.match(html, /title="Save help"/);
    assert.doesNotMatch(html, /\sfont="/);
});

test('an explicitly scoped tooltip suppresses its native title outside the scope', () => {
    const html = renderToStaticMarkup(
        createElement(Button, { title: 'Save help', frontend: scoped }, 'Save'),
    );
    assert.doesNotMatch(html, /title="Save help"/);
});

test('an enabled tooltip scope preserves the explicit native title policy', () => {
    const html = renderToStaticMarkup(
        createElement(TooltipScope, {
            children: createElement(Button, { title: 'Save help', frontend: scoped }, 'Save'),
        }),
    );
    assert.match(html, /title="Save help"/);
});

test('admitted action state drives custom loading styles without leaking props', () => {
    const bg = 'var(--button-loading-test-' + process.pid + ')';
    const render = (pending: boolean) => renderToStaticMarkup(createElement(Button, {
        state: 'selected',
        frontend: {
            action: {
                preset: 'default',
                controller: { pending, invoke: () => undefined },
            },
        },
        preset: {
            states: {
                loading: { bg },
            },
        },
    }, 'Save'));

    const pending = render(true);
    assert.match(pending, /^<button\b/);
    assert.match(pending, /\bdisabled=""/);
    assert.match(pending, /aria-busy="true"/);
    assert.match(pending, /state="[^"]*selected/);
    assert.match(pending, /state="[^"]*loading/);
    assert.match(pending, /state="[^"]*disabled/);
    assert.ok(pending.includes(bg));
    assert.doesNotMatch(pending, /\sbg=/);

    const idle = render(false);
    assert.match(idle, /state="[^"]*selected/);
    assert.doesNotMatch(idle, /disabled=""|aria-busy="true"|state="[^"]*loading/);
    assert.ok(!idle.includes(bg));
});


test('neutral buttons preserve native submit and link attributes without a product skin', () => {
    const submit = renderToStaticMarkup(createElement(Button, {
        type: 'submit', name: 'intent', value: 'save', form: 'editor',
    }, 'Save'));
    for (const attribute of ['type="submit"', 'name="intent"', 'value="save"', 'form="editor"'])
        assert.ok(submit.includes(attribute));
    assert.doesNotMatch(submit, /variant_|size_|variant=|size=/);

    const link = renderToStaticMarkup(createElement(Button, {
        href: 'https://example.test/help', target: '_blank', rel: 'help', disabled: true,
    }, 'Help'));
    assert.match(link, /^<a\b/);
    assert.match(link, /aria-disabled="true"/);
    assert.match(link, /tabindex="-1"/i);
    assert.doesNotMatch(link, /\shref=|\stype=|\sdisabled=/);
});
