import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type SVGProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Input } from '../../../src/components/Input/Input';
import { Textarea } from '../../../src/components/Textarea/Textarea';
import { Select } from '../../../src/components/Select/Select';
import { Video } from '../../../src/components/Video/Video';
import { Icon } from '../../../src/components/Icon/Icon';
import { useImg } from '../../../src/components/Img/Img.model';
import { LexicalTextarea } from '../../../src/components/RichTextarea/LexicalTextarea';
import { hasPresetDeclaration } from './preset-program';

function Glyph(props: SVGProps<SVGSVGElement>) {
    return createElement('svg', props, createElement('path', { d: 'M0 0h16v16H0z' }));
}

function ImageModelProbe() {
    const image = useImg({
        src: '/example.webp',
        alt: 'Example',
        w: 193,
        h: 97,
        root_w: 211,
        root_h: 113,
        object_fit: 'contain',
    });
    return createElement('span', image.root, createElement('img', {
        src: image.resource.address,
        alt: image.resource.image.alt,
        loading: image.resource.image.loading,
        className: image.imageClassName,
        'data-sizes': image.resource.image.sizes,
    }));
}

test('field heights retain native sizing variables and compiler state heights', () => {
    const visuals = {
        h: 56,
        w: 193,
        m: 7,
        p: 9,
        states: { focus: { h: 71.125 } },
    };
    for (const html of [
        renderToStaticMarkup(createElement(Input, { ...visuals, name: 'title' })),
        renderToStaticMarkup(createElement(Textarea, { ...visuals, name: 'body', rows: 4 })),
        renderToStaticMarkup(createElement(Select<string>, { ...visuals, name: 'choice', options: [] })),
    ]) {
        const field = (html.match(/<[^>]*data-ui-preset-field=""[^>]*>/g) ?? [])[0];
        assert.ok(field, 'Painted field remains marked for its compiler destination');
        assert.match(field, /\b(?:height|h)_56\b/, 'Native height stays on the marked control surface');
        assert.match(field, /\bw_193\b/, 'Native control width remains separate from the composed root width');
        assert.match(field, /\bm_7\b/, 'Native control margin retains its original destination');
        assert.doesNotMatch(field, /\bp_9\b/, 'Ordinary control padding has one compiler owner');
        const root = html.match(/^<div\b[^>]*>/)?.[0] ?? '';
        assert.ok(hasPresetDeclaration(root, 'field', 'explicit', 'width', 'calc(var(--rpx) * 193)'));
        assert.ok(hasPresetDeclaration(root, 'field', 'explicit', 'margin', 'calc(var(--rpx) * 7)'));
        assert.ok(hasPresetDeclaration(root, 'field', 'explicit_focus', 'height', 'calc(var(--rpx) * 71.125)'));
        assert.doesNotMatch(html, /\s(?:states|preset|font_size|ratio)=/);
    }
});

test('video root overrides and object positioning retain separate destinations', () => {
    const html = renderToStaticMarkup(createElement(Video, {
        src: '/example.mp4',
        w: 193,
        h: 97,
        root_w: 211,
        root_h: 113,
        object_fit: 'contain',
        object_position: 'top',
    }));
    const frame = html.match(/^<span\b[^>]*>/)?.[0] ?? '';
    const media = html.match(/<video\b[^>]*>/)?.[0] ?? '';
    assert.match(frame, /\bw_211\b/);
    assert.match(frame, /\bh_113\b/);
    assert.doesNotMatch(frame, /\bobject_fit_contain\b|\bobject_position_top\b/);
    assert.match(media, /\bobject_fit_contain\b/);
    assert.match(media, /\bobject_position_top\b/);
});

test('image model root sizing preserves the image resource and fit destination', () => {
    const html = renderToStaticMarkup(createElement(ImageModelProbe));
    const root = html.match(/^<span\b[^>]*>/)?.[0] ?? '';
    const image = html.match(/<img\b[^>]*>/)?.[0] ?? '';
    assert.match(root, /\bw_211\b/);
    assert.match(root, /\bh_113\b/);
    assert.match(image, /alt="Example"/);
    assert.match(image, /src="\/example\.webp"/);
    assert.match(image, /data-sizes="[^"]+"/);
    assert.match(image, /\bobject_fit_contain\b/);
    assert.doesNotMatch(root, /\bobject_fit_contain\b/);
    assert.doesNotMatch(image, /\s(?:root_w|root_h|w|h)=/);
});

test('rich editor color is owned by its compiled field surface', () => {
    const html = renderToStaticMarkup(createElement(LexicalTextarea, {
        color: 'var(--text)',
    }));
    const root = html.match(/^<div\b[^>]*>/)?.[0] ?? '';
    const field = (html.match(/<[^>]*data-ui-preset-field=""[^>]*>/g) ?? [])[0] ?? '';
    assert.ok(field);
    assert.ok(hasPresetDeclaration(root, 'field', 'explicit', 'color', 'var(--text)'));
    assert.doesNotMatch(field, /style="(?:[^"]*;)?color:/);
});

test('plain icon delegates its glyph box while framed icons retain independent geometry', () => {
    const plain = renderToStaticMarkup(createElement(Icon, {
        component: Glyph,
        w: 16,
        h: 16,
        color: 'var(--text)',
    }));
    const plainGlyph = plain.match(/^<svg\b[^>]*>/)?.[0] ?? '';
    assert.ok(plainGlyph);
    assert.doesNotMatch(plainGlyph, /\bw_16\b|\bh_16\b/, 'The compiler owns the same glyph dimensions');
    const classes = plainGlyph.match(/class="([^"]*)"/)?.[1]?.split(/\s+/) ?? [];
    assert.ok(classes.length <= 5, `Simple icon class budget: ${classes.length}`);
    assert.doesNotMatch(plainGlyph, /\sstyle=/, 'Static glyph dimensions need no inline declarations');

    const overridden = renderToStaticMarkup(createElement(Icon, {
        component: Glyph,
        w: 16,
        h: 16,
        color: 'var(--text)',
        style: { color: 'rebeccapurple' },
    }));
    assert.match(overridden, /style="color:rebeccapurple"/, 'Explicit caller style retains its native precedence');

    const framed = renderToStaticMarkup(createElement(Icon, {
        component: Glyph,
        w: 16,
        h: 16,
        root_w: 40,
        root_h: 44,
    }));
    const frame = framed.match(/^<span\b[^>]*>/)?.[0] ?? '';
    const glyph = framed.match(/<svg\b[^>]*>/)?.[0] ?? '';
    assert.match(frame, /\bw_40\b/);
    assert.match(frame, /\bh_44\b/);
    assert.ok(hasPresetDeclaration(glyph, 'root', 'explicit', 'width', 'calc(var(--rpx) * 16)'));
    assert.ok(hasPresetDeclaration(glyph, 'root', 'explicit', 'height', 'calc(var(--rpx) * 16)'));
});
