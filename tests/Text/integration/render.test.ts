import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Text } from '../../../src/components/Text';

test('shared motion preserves label semantics and adds only decorative phrasing content', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'label', htmlFor: 'document-title', frontend: { motion: { animate: { appearance: { when: 'load', effect: 'fade' }, idle: { effect: 'glow' } } },  } }, 'Document title'));

  assert.match(html, /^<label\b[^>]*\bfor="document-title"/);
  assert.match(html, /data-reveal="fade"/);
  assert.equal(html.match(/<span\b[^>]*aria-hidden="true"/g)?.length, 2);
  assert.match(html, /Document title<\/label>$/);
});

test('text-only hosts omit decorative children', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'option', frontend: { motion: { animate: { idle: { effect: 'glow' } } },  } }, 'Available'));

  assert.match(html, /^<option\b[^>]*>Available<\/option>$/);
  assert.doesNotMatch(html, /data-ui-idle|<span/);
});

test('an option exposes the final counter text as its native value', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'option', frontend: { motion: { animate: { appearance: { when: 'load', effect: 'counter', to: 5, suffix: ' available' } } },  } }, '0'));

  assert.match(html, /^<option\b[^>]*>5 available<\/option>$/);
  assert.doesNotMatch(html, /data-reveal|<span/);
});

test('a textarea receives the final timeline value without timeline DOM bindings', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'textarea', frontend: { motion: { animate: { appearance: { when: 'in_view', effect: { up: {}, counter: { to: 8 } } } } },  } }, '0'));

  assert.match(html, /^<textarea\b[^>]*>8<\/textarea>$/);
  assert.doesNotMatch(html, /data-reveal|--text-timeline|<span/);
});

test('options expose the selected sequence step as plain text', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'option', frontend: { motion: { animate: { change: { effect: 'text_slide', steps: ['First', 'Second'], current_step: 1 } } },  } }, 'Fallback'));

  assert.match(html, /^<option\b[^>]*>Second<\/option>$/);
});

test('native text keeps literal spaces and formatted line breaks during a text change', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'textarea', format: ['breaks', 'breaks', 'breaks'], frontend: { motion: { animate: { change: { effect: 'text_reveal' } } },  } }, 'In a place<br>Next line'));

  assert.match(html, /^<textarea\b[^>]*>In a place\nNext line<\/textarea>$/);
});

test('HTML headings keep their text sequence with phrasing children', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'h2', frontend: { motion: { animate: { change: { effect: 'text_clip', steps: ['First', 'Second'], current_step: 1 } } },  } }, 'Fallback'));

  assert.match(html, /^<h2\b[^>]*><span\b.*Second.*<\/span><\/h2>$/);
  assert.doesNotMatch(html, /<div/);
});

test('common static Text clamp is a class rather than three inline variables or a Grid rule', () => {
  const html = renderToStaticMarkup(createElement(Text, { as: 'span', rows: 2 }, 'Title'));
  assert.match(html, /class="[^"]*Clamp_2(?: |")/);
  assert.doesNotMatch(html, /--text-rows-|grid-template-rows/);
  assert.match(html, /^<span\b[^>]*>Title<\/span>$/);
});

test('different or skipped responsive clamp bands retain the existing dynamic projection', () => {
  const html = renderToStaticMarkup(createElement(Text, { rows: [2, null, 3] }, 'Title'));
  assert.match(html, /--text-rows-d:2/);
  assert.match(html, /--text-rows-t:3/);
  assert.doesNotMatch(html, /--text-rows-m:|grid-template-rows/);
});
