import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Textarea } from '../../../src/components/Textarea/Textarea';
import { hasPresetDeclaration } from '../../Styles/unit/preset-program';

test('native length bounds survive and explicit length overrides each bound independently', () => {
    for (const [length, expectedMin, expectedMax] of [
        [undefined, 2, 8],
        [{ min: 3 }, 3, 8],
        [{ max: 6 }, 2, 6],
        [{ min: 0, max: 4 }, 0, 4],
    ] as const) {
        const html = renderToStaticMarkup(createElement(Textarea, {
            name: 'draft', minLength: 2, maxLength: 8, length,
        }));
        assert.match(html, new RegExp(`<textarea[^>]*minLength="${expectedMin}"`, 'i'));
        assert.match(html, new RegExp(`<textarea[^>]*maxLength="${expectedMax}"`, 'i'));
    }
});

test('multiline composition forwards native form props and labels the real field', () => {
    const html = renderToStaticMarkup(
        createElement(Textarea, {
            id: 'message',
            label: 'Message',
            name: 'message',
            form: 'contact',
            className: 'consumer-field',
            value: 'hello',
            rows: 4,
            length: { max: 20 },
            readOnly: true,
            comment: 'Hint',
            'aria-describedby': 'external',
            frontend: { motion: { animate: { idle: { effect: 'glow' } } } },
        }),
    );
    assert.match(html, /class="[^"]*consumer-field[^"]*"/);
    assert.match(html, /^<div[^>]*data-ui-idle="glow"/);
    assert.doesNotMatch(html, /<textarea[^>]*data-ui-idle/);
    assert.match(html, /role="presentation"/);
    assert.match(html, /<label[^>]*for="message"/);
    assert.match(html, /<textarea[^>]*name="message"[^>]*form="contact"/);
    assert.match(html, /rows="4"/);
    assert.match(html, /maxLength="20"/i);
    assert.match(html, /aria-describedby="external message-comment"/);
    assert.match(html, /5\/20/);
    assert.match(html, />hello<\/textarea>/);
});

test('multiline loading preserves requested skeleton rows and removes native editing', () => {
    const html = renderToStaticMarkup(createElement(Textarea, { loading: true, rows: 2 }));
    assert.doesNotMatch(html, /<textarea/);
    assert.match(html, /role="presentation"/);
    const stripes = (html.match(/<div[^>]*>/g) ?? []).filter(tag => /\bstripe\b/.test(tag));
    assert.equal(stripes.length, 2);
    for (const stripe of stripes) {
        assert.ok(hasPresetDeclaration(stripe, 'root', 'explicit', 'height', 'calc(var(--rpx) * 16)'));
    }
});

test('native presets preserve field attributes and route styles to the actual control frame', () => {
    const html = renderToStaticMarkup(
        createElement(Textarea, {
            name: 'draft',
            form: 'composer',
            defaultValue: 'hello',
            rows: 2,
            auto_grow: true,
            autoContinue: () => null,
            preset: {
                p: [
                    [4, 8],
                    [4, 8],
                    [4, 8],
                ],
                font_size: [14, 14, 14],
                states: { disabled: { opacity: 0.4 }, error: { border_color: ['red', 'red', 'red'] } },
            },
            slots: { attachments: 'Attachment', actions: 'Send' },
        }),
    );
    assert.match(html, /data-ui-preset-field=""/);
    assert.match(html, /<textarea[^>]*name="draft"[^>]*form="composer"/);
    assert.match(html, />hello<\/textarea>/);
    assert.match(html, /Attachment/);
    assert.match(html, /Send/);
    const root = html.match(/^<div[^>]*>/)?.[0] ?? '';
    assert.ok(hasPresetDeclaration(root, 'field', 'base', 'font-size', 'calc(var(--rpx) * 14)'));
    assert.doesNotMatch(html, /\s(?:preset|states|auto_grow|autoContinue|font_size)=/i);
});
