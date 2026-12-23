import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeHtmlEntities } from '../../../src/core/base/html-utils';

test('numeric entities keep full Unicode scalars and are decoded once', () => {
    assert.equal(decodeHtmlEntities('&#128512; &#x1F600; &#X1f600;'), '😀 😀 😀');
    assert.equal(decodeHtmlEntities('&#x110000; &#55296; &#0;'), '� � �');
    assert.equal(decodeHtmlEntities('&#38;lt; &amp;lt; &lt; &#39;'), "&lt; &lt; < '");
});
