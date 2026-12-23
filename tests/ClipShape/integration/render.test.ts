import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClipShape, type ClipShapeMove } from '../../../src/index';

test('public ClipShape renders actionable content before browser measurement', () => {
    const moves: readonly ClipShapeMove[] = [{ h: 100 }, { v: 80 }, { h: -100 }, { v: -80 }];
    const link = createElement('a', { href: '/details' }, 'Details');
    const markup = renderToStaticMarkup(createElement(ClipShape, { moves, id: 'panel' }, link));

    assert.match(markup, /^<div id="panel"[^>]*><a href="\/details">Details<\/a><\/div>$/);
    assert.doesNotMatch(markup, /style=|clip-path=/);
});
