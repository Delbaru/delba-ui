import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarMonths } from '../../../src/components/Calendar/CalendarMonths/CalendarMonths';
import { Calendar } from '../../../src/components/Calendar';
import { hasPresetDeclaration } from '../../Styles/unit/preset-program';

test('calendar fits its parent and all six weeks use flexible day columns', () => {
    const html = renderToStaticMarkup(createElement(Calendar, {
        value: '2026-11-23',
        onValueChange() {},
    }));
    const root = html.match(/<div\b[^>]*role="group"[^>]*>/)?.[0];
    assert.ok(root);
    assert.ok(hasPresetDeclaration(root, 'root', 'explicit', 'max-width', '100%'));
    const days = [...html.matchAll(/<button\b[^>]*aria-pressed="(?:true|false)"[^>]*>/g)];
    assert.equal(days.length, 42);
    for (const [day] of days) {
        assert.ok(hasPresetDeclaration(day, 'root', 'explicit', 'width', '100%'));
        assert.ok(hasPresetDeclaration(day, 'root', 'explicit', 'min-width', 'calc(var(--rpx) * 0)'));
    }
});

test('the month grid exposes its selected month to assistive technology', () => {
    const html = renderToStaticMarkup(createElement(CalendarMonths, { current: 6, disabled: false, pick() {} }));
    const states = [...html.matchAll(/<button\b[^>]*aria-pressed="(true|false)"/g)].map(match => match[1]);
    assert.deepEqual(states, Array.from({ length: 12 }, (_, index) => String(index === 6)));
});
