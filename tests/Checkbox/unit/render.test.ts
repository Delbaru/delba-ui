import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Checkbox } from '../../../src/components/Checkbox';
import { hasPresetDeclaration } from '../../Styles/unit/preset-program';

test('native indicator visual slots retain mixed form semantics and one owned glyph', () => {
    const html = renderToStaticMarkup(createElement(Checkbox, {
        id: 'mixed',
        name: 'acceptance',
        form: 'task',
        indeterminate: true,
        disabled: true,
        alignSelf: ['start', 'start', 'start'],
        preset: {
            indicator: {
                box: {
                    w: [16, 16, 16],
                    h: [16, 16, 16],
                    states: {
                        checked: {
                            bg: ['blue', 'blue', 'blue'],
                        },
                    },
                },
                icon: {
                    w: [12, 12, 12],
                    h: [12, 12, 12],
                    fill: 'currentColor',
                },
            },
        },
    }, 'Partially complete'));
    const input = html.match(/<input[^>]*>/)?.[0];
    assert.ok(input);
    assert.match(input, /aria-checked="mixed"/);
    assert.match(input, /name="acceptance"/);
    assert.match(input, /form="task"/);
    assert.match(input, /disabled=""/);
    assert.doesNotMatch(input, /indicator=|alignSelf=|indeterminate=/);
    assert.match(html, /data-custom=""/);
    const indicator = html.match(/<div[^>]*data-custom=""[^>]*>/)?.[0];
    assert.ok(indicator);
    const state = indicator.match(/state="([^"]+)"/)?.[1];
    assert.deepEqual(new Set(state?.split(' ')), new Set(['active', 'checked', 'mixed', 'disabled']));
    assert.ok(hasPresetDeclaration(indicator, 'root', 'checked', 'background', 'blue'));
    assert.match(html, /<rect[^>]*width="16"[^>]*height="4"/);
    assert.equal((html.match(/<svg\b/g) ?? []).length, 1);
});

test('indicator false preserves the native input without a second decorative surface', () => {
    const html = renderToStaticMarkup(createElement(Checkbox, {
        name: 'plain',
        indicator: false,
        defaultChecked: true,
    }, 'Plain'));
    assert.equal((html.match(/<input\b/g) ?? []).length, 1);
    assert.doesNotMatch(html, /<svg\b|data-checked=/);
});

test('checkbox motion stays on its label while native inputs own form semantics', () => {
    const html = renderToStaticMarkup(
        createElement(
            Checkbox,
            {
                id: 'agreement',
                name: 'agreement',
                form: 'editor',
                defaultChecked: true,
                animate: { hover: { effect: 'rise' }, idle: { effect: 'glow' } },
            },
            'Accept',
        ),
    );
    assert.match(
        html,
        /^<label[^>]*for="agreement"[^>]*data-ui-hover="rise"[^>]*data-ui-idle="glow"/,
    );
    assert.equal((html.match(/data-reveal-skip=""/g) ?? []).length, 2);
    const input = html.match(/<input[^>]*>/)?.[0];
    assert.ok(input);
    for (const attribute of [
        'id="agreement"',
        'type="checkbox"',
        'name="agreement"',
        'form="editor"',
        'checked=""',
    ]) {
        assert.ok(input.includes(attribute));
    }
    assert.doesNotMatch(input, /data-ui-hover|data-ui-idle/);
});

test('native preset states stay on the visual label and preserve the checked native field', () => {
    const html = renderToStaticMarkup(
        createElement(
            Checkbox,
            {
                id: 'selected',
                name: 'selected',
                form: 'editor',
                defaultChecked: true,
                disabled: true,
                preset: {
                    p: [
                        [4, 8],
                        [4, 8],
                        [4, 8],
                    ],
                    states: {
                        checked: { bg: ['blue', 'blue', 'blue'] },
                        disabled: { opacity: 0.4 },
                    },
                },
            },
            'Selected',
        ),
    );
    const input = html.match(/<input[^>]*>/)?.[0];
    assert.ok(input);
    assert.match(input, /name="selected"/);
    assert.match(input, /form="editor"/);
    assert.match(input, /checked=""/);
    assert.match(input, /disabled=""/);
    assert.doesNotMatch(input, /\s(?:preset|states|p|bg|opacity)=/);
    const label = html.match(/^<label[^>]*>/)?.[0] ?? '';
    assert.ok(hasPresetDeclaration(label, 'root', 'disabled', 'opacity', '0.4'));
});
