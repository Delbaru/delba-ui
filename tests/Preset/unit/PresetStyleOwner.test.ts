import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PresetStyleOwner, type PresetStyleResource } from '../../../src/core/Preset/PresetStyleOwner';
import { presetSlotKey } from '../../../src/core/Preset/PresetPrograms';

const resource: PresetStyleResource = { key: 'shape@root', identity: 'shape', css: '.shape{color:red}' };
const tick = () => new Promise<void>(resolve => queueMicrotask(resolve));

function streamed(document: Document, scope: string, value = resource) {
    const node = document.createElement('style');
    node.setAttribute('data-ui-preset-scope', scope);
    node.setAttribute('data-ui-preset-resource', value.key);
    node.setAttribute('data-ui-preset-identity', value.identity);
    node.textContent = value.css;
    document.head.appendChild(node);
    return node;
}

test('navigation resources share one style and leave no styles after their final consumer', async () => {
    const dom = new JSDOM();
    const owner = new PresetStyleOwner('navigation', 'test-nonce');
    const first = owner.acquire([resource], dom.window.document);
    const second = owner.acquire([resource], dom.window.document);
    assert.equal(dom.window.document.head.children.length, 1);
    assert.equal(dom.window.document.head.querySelector('style')?.nonce, 'test-nonce');
    first();
    await tick();
    assert.equal(dom.window.document.head.children.length, 1);
    second();
    // Same-commit remount keeps the stylesheet through insertion effects.
    const remount = owner.acquire([resource], dom.window.document);
    await tick();
    assert.equal(dom.window.document.head.children.length, 1);
    remount();
    await tick();
    assert.equal(dom.window.document.head.children.length, 0);
    dom.window.close();
});

test('streamed resources survive pending hydration and remain isolated between scopes', async () => {
    const dom = new JSDOM();
    const document = dom.window.document;
    const first = new PresetStyleOwner('first');
    const second = new PresetStyleOwner('second');
    const original = streamed(document, 'first');
    const release = first.acquire([resource], document);
    const otherRelease = second.acquire([resource], document);
    release();
    await tick();
    assert.ok(original.isConnected);
    assert.equal(document.head.children.length, 2);
    const lateResource = { key: 'late@root', identity: 'late', css: '.late{color:blue}' };
    const late = streamed(document, 'first', lateResource);
    const lateRelease = first.acquire([lateResource], document);
    assert.equal(document.head.children.length, 3, 'A late stream is adopted without a duplicate');
    lateRelease();
    first.dispose();
    assert.ok(!original.isConnected && !late.isConnected);
    assert.equal(document.head.children.length, 1, 'Another scope remains active');
    otherRelease();
    await tick();
    assert.equal(document.head.children.length, 0);
    second.dispose();
    dom.window.close();
});

test('identity and stylesheet collisions fail before replacing existing CSS', () => {
    const dom = new JSDOM();
    const owner = new PresetStyleOwner('collision');
    streamed(dom.window.document, 'collision');
    assert.throws(() => owner.acquire([{ ...resource, css: '.shape{color:blue}' }], dom.window.document), /collision/);
    assert.equal(dom.window.document.head.textContent, resource.css);
    owner.dispose();
    dom.window.close();
});

test('scope disposal removes SSR resources even when no resource consumer commits', () => {
    const dom = new JSDOM();
    const owner = new PresetStyleOwner('abandoned');
    const node = streamed(dom.window.document, 'abandoned');
    owner.attach(dom.window.document);
    // A server-rendered boundary can disappear before its client hydration.
    owner.dispose();
    assert.ok(!node.isConnected);
    assert.equal(dom.window.document.head.children.length, 0);
    dom.window.close();
});

test('repeated consumers read a streamed stylesheet once and leave unrelated shapes unread', () => {
    const dom = new JSDOM();
    const owner = new PresetStyleOwner('reads:"\\scope');
    const node = streamed(dom.window.document, owner.scope);
    const unrelated = streamed(dom.window.document, owner.scope, { ...resource, key: 'unrelated' });
    let reads = 0;
    Object.defineProperty(node, 'textContent', { get: () => { reads++; return resource.css; } });
    Object.defineProperty(unrelated, 'textContent', { get: () => { throw new Error('Unrelated CSS was read'); } });
    const releases = Array.from({ length: 20 }, () => owner.acquire([resource], dom.window.document));
    assert.equal(reads, 1);
    assert.equal(dom.window.document.head.children.length, 2);
    releases.forEach(release => release());
    owner.dispose();
    assert.equal(dom.window.document.head.children.length, 0);
    dom.window.close();
});

test('admitted data URLs cannot terminate an SSR style element', () => {
    const owner = new PresetStyleOwner('raw-text');
    const slot = { band: 'a' as const, tier: 'explicit', property: 'background',
        value: 'url("data:image/svg+xml,<svg><style></style><script data-probe></script></svg>")' };
    const [prepared] = owner.prepare({ surfaces: [{ className: 'shape', identity: 'data-url',
        version: 'test', target: 'root', programs: [{ id: '01234567', anchor: presetSlotKey(slot), rest: [] }], fallback: [] }] }, 'root');
    assert.ok(prepared);
    const markup = renderToStaticMarkup(createElement('style', { dangerouslySetInnerHTML: { __html: prepared.css } }));
    // Parse as HTML without executing any scripts or fetching the data URL.
    const dom = new JSDOM('<head>' + markup + '</head>');
    assert.equal(dom.window.document.querySelectorAll('style').length, 1);
    assert.equal(dom.window.document.querySelectorAll('script').length, 0);
    assert.equal(dom.window.document.querySelector('style')?.textContent, prepared.css);
    dom.window.close();
});
