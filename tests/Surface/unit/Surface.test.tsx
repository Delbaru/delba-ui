import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { frontend } from '../../../src/surface';

function Host() {
    const surface = frontend.surface.use();
    assert.equal(surface.active, frontend.surface.active.use());
    assert.equal(surface.visible, frontend.surface.visible.use());
    return <section {...surface.props} data-active={surface.active} data-visible={surface.visible}>draft</section>;
}

test('visible inactive surfaces stay visible but cannot receive interaction', () => {
    const html = renderToStaticMarkup(<frontend.surface.Scope active={false} visible><Host /></frontend.surface.Scope>);
    assert.doesNotMatch(html, / hidden=/);
    assert.match(html, / inert=""/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /data-active="false"/);
    assert.match(html, /data-visible="true"/);
});

test('hidden ancestry suspends descendants; explicit independent scope remains active', () => {
    const html = renderToStaticMarkup(
        <frontend.surface.Scope active={false}>
            <frontend.surface.Scope active><Host /></frontend.surface.Scope>
            <frontend.surface.Scope active inherit={false}><Host /></frontend.surface.Scope>
        </frontend.surface.Scope>,
    );
    assert.match(html, /hidden=""[^>]*data-active="false"[^>]*data-visible="false"/);
    assert.match(html, /<section data-active="true" data-visible="true">draft<\/section>/);
});
