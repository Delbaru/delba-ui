import assert from 'node:assert/strict';
import test from 'node:test';

import { hasIconSource, parseAspectRatio, parseRemoteSvg, parseSvg } from '../../../src/components/Icon/svg';
import { register, resolveIconSource } from '../../../src/components/Icon/useFetchedSvg';

test('parseSvg: viewBox и заливка корня читаются, безопасный цвет остаётся', () => {
    const parsed = parseSvg('<svg viewBox="0 0 24 24" fill="#111"><path fill="#fff" d="M0 0"/></svg>');
    assert.equal(parsed.viewBox, '0 0 24 24');
    assert.equal(parsed.rootFill, '#111');
    assert.match(parsed.content, /fill="#fff"/);
});

test('parseSvg: краска вне белого списка выкидывается', () => {
    const { content } = parseSvg('<svg><path fill="url(javascript:alert(1))" stroke="expression(alert(1))" d="M0 0"/></svg>');
    assert.doesNotMatch(content, /javascript|expression/);
});

test('parseSvg с перекраской: цвет уходит в переменную, исходный — запасным', () => {
    const { content } = parseSvg('<svg><path fill="#fff" stroke="none" stroke-width="2" d="M0 0"/></svg>', true);
    assert.match(content, /fill="var\(--icon-fill, #fff\)"/);
    assert.match(content, /stroke="none"/);
    assert.match(content, /stroke-width="var\(--icon-stroke-width, 2\)"/);
});

test('parseSvg: не SVG — ошибка, а не пустая иконка', () => {
    assert.throws(() => parseSvg('<div></div>'), /Invalid SVG/);
});

test('fetched SVG sanitizes parsed URL attributes and active SVG nodes', async () => {
    for (const href of ['href=javascript:alert(1)', 'href="jav&#x61;script:alert(1)"', 'xlink:href="java&#9;script:alert(1)"']) {
        const parsed = await parseRemoteSvg(`<svg><a ${href}><text>Open</text></a><animate attributeName="href" values="javascript:alert(1)"/><foreignObject><div>unsafe</div></foreignObject></svg>`);
        assert.doesNotMatch(parsed.content, /href=|javascript|animate|foreignObject/i);
        assert.match(parsed.content, /Open/);
    }
});

test('fetched SVG retains masks, gradients and local fragment references', async () => {
    const parsed = await parseRemoteSvg('<svg viewBox="0 0 24 24"><defs><linearGradient id="paint"><stop offset="0" stop-color="#fff"/></linearGradient><mask id="mask"><rect width="24" height="24" fill="#fff"/></mask></defs><path fill="url(#paint)" mask="url(#mask)" d="M0 0"/></svg>');
    assert.equal(parsed.viewBox, '0 0 24 24');
    assert.match(parsed.content, /linearGradient/);
    assert.match(parsed.content, /fill="url\(#paint\)"/);
    assert.match(parsed.content, /mask="url\(#mask\)"/);
});

test('explicit URLs retain native URL semantics; names require the SSR registry', () => {
    register({ '/icons/test/eye.svg': '<svg><path d="M1 1"/></svg>' });
    assert.deepEqual(resolveIconSource('relative/check.svg'), { kind: 'url', url: 'relative/check.svg' });
    assert.deepEqual(resolveIconSource('./arrows/arrow_gold.svg'), { kind: 'url', url: './arrows/arrow_gold.svg' });
    assert.deepEqual(resolveIconSource('/icons/ui/x.svg'), { kind: 'url', url: '/icons/ui/x.svg' });
    assert.deepEqual(resolveIconSource({ name: 'test/eye' }), { kind: 'url', url: '/icons/test/eye.svg' });
    assert.deepEqual(resolveIconSource({ name: 'not-registered' }), { kind: 'empty' });
    assert.equal(hasIconSource(resolveIconSource(undefined)), false);
});

test('named components use the same registry as generated SVG markup', () => {
    const Glyph = () => null;
    register({ 'test/check': Glyph });
    assert.deepEqual(resolveIconSource({ name: 'test/check' }), { kind: 'component', component: Glyph });
    assert.deepEqual(resolveIconSource({ name: 'test/check', src: '/explicit.svg' }), { kind: 'url', url: '/explicit.svg' });
});

test('resolveIconSource: explicit SVG component wins over a URL source', () => {
    const Component = () => null;
    assert.deepEqual(resolveIconSource({ src: '/icons/unused.svg', component: Component }), {
        kind: 'component', component: Component,
    });
    assert.deepEqual(resolveIconSource({ src: Component, name: 'unused' }), {
        kind: 'component', component: Component,
    });
    assert.deepEqual(resolveIconSource({ src: '', name: '' }), { kind: 'empty' });
});

test('parseAspectRatio: пропорция из viewBox, вырожденный — undefined', () => {
    assert.equal(parseAspectRatio('0 0 24 12'), '24 / 12');
    assert.equal(parseAspectRatio('0 0 0 12'), undefined);
    assert.equal(parseAspectRatio(undefined), undefined);
});
