import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type SVGProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Icon } from '../../../src/components/Icon/Icon';
import { register } from '../../../src/components/Icon/useFetchedSvg';

function TestIcon(props: SVGProps<SVGSVGElement>) {
  return createElement('svg', props, createElement('path', { d: 'M0 0h24v24H0z' }));
}

test('slide duplicates the glyph inside its own clip and keeps the alternate inaccessible', () => {
  for (const direction of ['up', 'down', 'left', 'right', 'up_left', 'up_right', 'down_left', 'down_right'] as const) {
    const markup = renderToStaticMarkup(createElement(Icon, {
      component: TestIcon,
      color: 'currentColor',
      flip_y: true,
      rotate: 45,
      frontend: { motion: { animate: { hover: { effect: 'slide', source: 'closest', direction, duration: 'fast' } } } },
    }));
    assert.ok(markup.includes(`data-icon-slide="${direction}"`), direction);
    assert.equal(markup.match(/<svg\b/g)?.length, 2);
    assert.match(markup, /data-icon-layer="hover"[^>]*aria-hidden="true"/);
    assert.match(markup, /--icon-slide-duration:var\(--t-d-fast\)/);
    assert.equal(markup.match(/data-icon-flip-y="true"/g)?.length, 2);
    assert.match(markup, /data-icon-layer="default"[^>]*--rotate-d:45deg/);
    assert.match(markup, /data-icon-layer="hover"[^>]*--rotate-d:45deg/);
    assert.doesNotMatch(markup, /data-icon-hover-source/);
  }
});

test('framed Icon delivers surface styling and state programs to the frame, keeping glyph dimensions separate', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    root_w: 48,
    root_h: 48,
    root_bg: 'var(--frame-rest)',
    w: 24,
    h: 24,
    className: 'public-icon-surface',
    color: 'var(--frame-color)',
    states: {
      hover: { bg: 'var(--frame-hover)', color: 'var(--frame-hover-color)' },
      focus: { bg: 'var(--frame-focus)' },
    },
  }));
  const frame = markup.match(/^<span\b[^>]*>/)?.[0] ?? '';
  const glyph = markup.match(/<svg\b[^>]*>/)?.[0] ?? '';
  assert.match(frame, /public-icon-surface/);
  assert.match(frame, /var\(--frame-hover\)/);
  assert.match(frame, /var\(--frame-hover-color\)/);
  assert.match(frame, /var\(--frame-focus\)/);
  assert.doesNotMatch(glyph, /public-icon-surface|var\(--frame-hover|var\(--frame-color\)/);
  assert.match(frame, /w_48/);
  assert.doesNotMatch(frame, /w_24/);
});

test('framed Icon applies native surface style once for plain, stacked and linked glyphs', () => {
  for (const stacked of [false, true]) {
    for (const linked of [false, true]) {
      const markup = renderToStaticMarkup(createElement(Icon, {
        component: TestIcon,
        root_w: 48,
        w: 24,
        m: 26,
        p: 8,
        href: linked ? '/details' : undefined,
        preset: { style: { background: 'tomato', margin: 9 } },
        style: { opacity: 0.5, padding: 7 },
        frontend: stacked ? { motion: { animate: { hover: { effect: 'slide' } } } } : undefined,
      }));
      assert.equal(markup.match(/opacity:0\.5/g)?.length, 1, 'opacity belongs to one surface');
      assert.equal(markup.match(/background:tomato/g)?.length, 1, 'preset styles belong to one surface');
      assert.equal(markup.match(/margin:9px/g)?.length, 1);
      assert.equal(markup.match(/padding:7px/g)?.length, 1);
      const glyphTags = markup.match(/<svg\b[^>]*>/g) ?? [];
      assert.ok(glyphTags.length > 0);
      for (const glyph of glyphTags) assert.doesNotMatch(glyph, /opacity:|background:|margin:|padding:/);
    }
  }
});

test('slide uses the existing hover source when supplied', () => {
  register({ 'slide/base': '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>',
    'slide/hover': '<svg viewBox="0 0 24 24"><path d="M2 2"/></svg>' });
  const markup = renderToStaticMarkup(createElement(Icon, {
    name: 'slide/base',
    hover: { name: 'slide/hover' },
    frontend: { motion: { animate: { hover: { effect: 'slide' } } } },
  }));
  assert.match(markup, /data-icon-hover-source="true"/);
  assert.match(markup, /M1 1/);
  assert.match(markup, /M2 2/);
});

test('named raw SVG and components render synchronously through the SSR registry', () => {
  register({
    'test/raw': '<svg viewBox="0 0 32 16" fill="none"><path stroke="currentColor" d="M1 1"/></svg>',
    'test/component': TestIcon,
  });
  const raw = renderToStaticMarkup(createElement(Icon, {
    name: 'test/raw',
    'aria-label': 'Registered glyph',
    stroke_width: 2,
  }));
  assert.match(raw, /viewBox="0 0 32 16"/);
  assert.match(raw, /aria-label="Registered glyph"/);
  assert.match(raw, /<path[^>]*d="M1 1"/);
  assert.doesNotMatch(raw, /data-icon-loading|stroke_width=/);
  assert.match(renderToStaticMarkup(createElement(Icon, { name: 'test/component' })), /M0 0h24v24H0z/);
  assert.equal(renderToStaticMarkup(createElement(Icon, { name: 'test/unregistered' })), '');
});

test('named hover sources keep the ordered accessible stack', () => {
  register({ 'test/default': TestIcon, 'test/hover': TestIcon });
  const markup = renderToStaticMarkup(createElement(Icon, {
    name: 'test/default',
    hover: { name: 'test/hover' },
    'aria-label': 'Named stack',
  }));
  assert.match(markup, /data-icon-stack="true"/);
  assert.ok(markup.indexOf('data-icon-layer="default"') < markup.indexOf('data-icon-layer="hover"'));
  assert.match(markup, /data-icon-layer="hover"[^>]*aria-hidden="true"/);
});

test('Icon keeps the link as the interactive owner and renders its optional root frame', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    href: '/products/ring',
    root_w: 40,
    'aria-label': 'View ring',
  }));

  assert.match(markup, /^<a[^>]*href="\/products\/ring"[^>]*aria-label="View ring"|^<a[^>]*aria-label="View ring"[^>]*href="\/products\/ring"/);
  assert.match(markup, /<span\b[^>]*data-icon-root="true"[^>]*><svg\b/);
});

test('component source wins over a competing URL in the rendered DOM', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    src: '/icons/unused.svg',
    component: TestIcon,
  }));

  assert.match(markup, /^<svg\b[^>]*data-icon-root="true"/);
  assert.match(markup, /<path d="M0 0h24v24H0z"/);
  assert.doesNotMatch(markup, /data-icon-loading/);
});

test('hover variant composes one stack with ordered default and hover glyphs', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    hover: TestIcon,
  }));

  assert.match(markup, /data-icon-stack="true"/);
  assert.ok(markup.indexOf('data-icon-layer="default"') < markup.indexOf('data-icon-layer="hover"'));
  assert.match(markup, /data-icon-layer="hover"[^>]*aria-hidden="true"/);
});

test('plain tooltip anchors to the focusable SVG without adding a wrapper', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    frontend: { popup: { preset: 'tooltip', text: 'Details' } },
    'aria-describedby': 'existing-description',
  }));

  const openingTag = markup.match(/^<svg\b[^>]*>/)?.[0] ?? '';
  assert.match(openingTag, /tabindex="0"/i);
  assert.match(openingTag, /data-ui-popup-trigger=""/);
  assert.match(openingTag, /aria-describedby="existing-description"/);
});

test('linked icon puts the popup trigger on the link even when frame and stack exist', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    hover: TestIcon,
    root_w: 40,
    href: '/products/ring',
    frontend: { popup: { preset: 'tooltip', text: 'Details' } },
  }));

  assert.match(markup, /^<a\b[^>]*data-ui-popup-trigger=""/);
  assert.equal(markup.match(/data-ui-popup-trigger/g)?.length, 1);
});

test('idle glow uses the HTML frame and leaves the glyph structure valid', () => {
  const markup = renderToStaticMarkup(createElement(Icon, {
    component: TestIcon,
    frontend: { motion: { animate: { idle: { effect: 'glow' } } } },
  }));

  assert.match(markup, /^<span\b[^>]*data-ui-idle="glow"/);
  assert.equal(markup.match(/data-reveal-skip=""/g)?.length, 2);
  assert.match(markup, /<svg\b[^>]*><path[^>]*><\/path><\/svg>/);
});

test('framed Icon stays inline inside a paragraph with collapse and source change', () => {
  const markup = renderToStaticMarkup(createElement('p', null, createElement(Icon, {
    component: TestIcon,
    root_w: 40,
    root_class_name: 'example-icon-frame',
    frontend: {
      collapse: { open: true },
      motion: { animate: { change: { effect: 'spin' } } },
      popup: { preset: 'tooltip', text: 'Details' },
    },
    'aria-label': 'Product details',
  })));

  assert.match(markup, /^<p><span\b[^>]*data-ui-collapse=""/);
  assert.match(markup, /--icon-swap-dur:/);
  assert.doesNotMatch(markup, /<\/?div\b/);
  const frame = (markup.match(/<span\b[^>]*>/g) ?? [])
    .find(tag => tag.includes('example-icon-frame')) ?? '';
  assert.match(frame, /data-icon-root="true"/);
  assert.match(frame, /aria-label="Product details"/);
  assert.match(frame, /tabindex="0"/i);
  assert.match(frame, /data-ui-popup-trigger=""/);
  assert.match(markup, /<svg\b[^>]*><path\b/);
});
