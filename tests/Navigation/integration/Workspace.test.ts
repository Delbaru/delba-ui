import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BroadcastsFixture, MissingBroadcastScope } from './Broadcasts.fixture';

test('independent Broadcasts consumer resolves the closest SSR scope without a global store', () => {
    const html = renderToStaticMarkup(createElement(BroadcastsFixture));
    assert.match(html, /left:live:false/);
    assert.match(html, /right:history:false/);
    assert.throws(() => renderToStaticMarkup(createElement(MissingBroadcastScope)), /Navigation scope is missing/);
});
