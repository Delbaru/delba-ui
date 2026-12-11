import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { TextSlide } from '../../../../../src/components/Text/animations/textSlide/TextSlide';

test('hover owns both text layers and hides its duplicate from accessibility', () => {
  const html = renderToStaticMarkup(createElement(TextSlide, {
    content: 'Open details',
    options: { source: 'closest', hover_color: 'currentColor', duration: 'fast' },
  }));
  assert.equal(html.match(/Open details/g)?.length, 2);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /--text-slide-hover-color:currentColor/);
});

test('sequence entries with repeated labels render as distinct keyed steps', () => {
  const warnings: string[] = [];
  const originalError = console.error;
  console.error = (...values: unknown[]) => warnings.push(values.map(String).join(' '));
  try {
    const html = renderToStaticMarkup(
      createElement(TextSlide, {
        content: 'Repeated step',
        options: { steps: ['Repeated step', 'Repeated step'], current_step: 0 },
      }),
    );
    assert.equal((html.match(/Repeated step/g) ?? []).length, 2);
    assert.equal(
      warnings.some((warning) => /same key/i.test(warning)),
      false,
      warnings.join('\n'),
    );
  } finally {
    console.error = originalError;
  }
});
