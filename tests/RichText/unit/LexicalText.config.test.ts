import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRichTextSequence } from '../../../src/components/RichText/LexicalText.config';
import type { Props as LexicalTextProps } from '../../../src/components/RichText';

test('rich HTML sequence changes compose with host appearance', () => {
  const animate = {
    appearance: { when: 'load', effect: 'up' },
    change: { effect: 'text_clip', steps: ['<p>First</p>', '<p>Second</p>'], current_step: 1 },
  } satisfies NonNullable<NonNullable<LexicalTextProps['frontend']>['motion']>['animate'];

  assert.equal(resolveRichTextSequence('<p>Current</p>', animate), animate.change);
  assert.equal(resolveRichTextSequence(undefined, animate), animate.change);
  assert.equal(resolveRichTextSequence('Static', { appearance: animate.appearance }), undefined);
  assert.equal(resolveRichTextSequence({ root: { children: [] } }, animate), undefined);
});
