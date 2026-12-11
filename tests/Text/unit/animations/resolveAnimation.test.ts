import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveAnimation } from '../../../../src/components/Text/animations/resolveAnimation';
import type { TextAnimate } from '../../../../src/components/Text/animations/types';

test('counter intent preserves seconds and named timing', () => {
  const animation = {
    appearance: { when: 'in_view', effect: 'counter', duration: 'slow', start: 10, grouped: true },
    hover: { effect: 'rise' },
  } satisfies TextAnimate;
  const resolved = resolveAnimation(animation, '3 000');
  assert.equal(resolved.active, true);
  assert.deepEqual(resolved.options, {
    to: undefined,
    start: 10,
    suffix: undefined,
    grouped: true,
    trigger: 'onView',
    duration: 'slow',
  });

  const load = resolveAnimation({ appearance: { when: 'load', effect: 'counter', to: 70, duration: 0.7 } }, '70%');
  assert.equal(load.active, true);
  assert.deepEqual(load.options, {
    to: 70,
    start: undefined,
    suffix: undefined,
    grouped: undefined,
    trigger: 'onLoad',
    duration: 0.7,
  });
});

test('counter change intent delegates to the retargeting counter owner', () => {
  const resolved = resolveAnimation({ change: { effect: 'counter', duration: 'fast' } }, '1 499,50 ₽');
  assert.equal(resolved.active, true);
  assert.equal(resolved.options && 'trigger' in resolved.options ? resolved.options.trigger : undefined, 'onChange');
  assert.equal(resolveAnimation({ change: { effect: 'counter' } }, 'Цена по запросу').active, false);
});

test('textSlide change intent selects the existing swap renderer', () => {
  const slide = resolveAnimation(
    { change: { effect: 'text_slide', duration: 'fast' } },
    '00:07',
  );
  assert.equal(slide.active, true);
  assert.deepEqual(slide.options, { mode: 'swap', duration: 'fast' });
  assert.deepEqual(
    resolveAnimation(
      { change: { effect: 'text_slide', by: 'text', duration: 'normal' } },
      'Подвески',
    ).options,
    { mode: 'swap', duration: 'normal', by: 'text' },
  );
});

test('change step sequences pass selection and timing to the renderer', () => {
  for (const effect of ['text_slide', 'text_clip'] as const) {
    const resolved = resolveAnimation(
      { change: { effect, steps: ['First', 'Second'], current_step: 1, duration: 'fast' } },
      'First',
    );
    assert.equal(resolved.active, true);
    assert.deepEqual(resolved.options, {
      steps: ['First', 'Second'],
      current_step: 1,
      duration: 'fast',
      ...(effect === 'text_clip' ? { clip_height: undefined } : {}),
    });
  }
});

test('text hover works alongside host appearance', () => {
  const hover = resolveAnimation({
    appearance: { when: 'in_view', effect: 'fade' },
    hover: { effect: 'text_slide', source: 'closest', duration: 'fast', hover_color: 'var(--primary)' },
  }, 'Read');
  assert.deepEqual(hover.options, { source: 'closest', duration: 'fast', hover_color: 'var(--primary)' });
});

test('text reveal receives change timing and character options', () => {
  const reveal = resolveAnimation({
    change: { effect: 'text_reveal', duration: 'fast', stagger: 'veryFast', shift: 0.2 },
  }, 'Updated');
  assert.equal(reveal.active, true);
  assert.deepEqual(reveal.options, { duration: 'fast', stagger: 'veryFast', shift: 0.2 });
});
