import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Text } from '../../../../../src/components/Text/Text';

test('change counter SSR starts with the complete money value and preserves textual price states', () => {
  const animate = { change: { effect: 'counter', duration: 'fast' } } as const;
  const html = renderToStaticMarkup(createElement(Text, { frontend: { motion: { animate },  } }, '1\u00a0499,50 ₽'));
  assert.match(html, /class="Value"[^>]*>1 499,50 ₽<\/span>/);
  assert.doesNotMatch(html, /class="Value"[^>]*>0/);
  const unavailable = renderToStaticMarkup(createElement(Text, { frontend: { motion: { animate },  } }, 'Цена по запросу'));
  assert.match(unavailable, /Цена по\sзапросу/);
  assert.doesNotMatch(unavailable, /CounterValue/);
});
