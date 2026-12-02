import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { SurfaceScope, useSurface, useSurfaceActive, useSurfaceVisible } from '../../../src/surface';

function Host() {
    const surface = useSurface();
    assert.equal(surface.active, useSurfaceActive());
    assert.equal(surface.visible, useSurfaceVisible());
    return <section {...surface.props} data-active={surface.active} data-visible={surface.visible}>draft</section>;
}

test('visible inactive surfaces stay visible but cannot receive interaction', () => {
    const html = renderToStaticMarkup(<SurfaceScope active={false} visible><Host /></SurfaceScope>);
    assert.doesNotMatch(html, / hidden=/);
    assert.match(html, / inert=""/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /data-active="false"/);
    assert.match(html, /data-visible="true"/);
});

test('hidden ancestry suspends descendants; explicit independent scope remains active', () => {
    const html = renderToStaticMarkup(
        <SurfaceScope active={false}>
            <SurfaceScope active><Host /></SurfaceScope>
            <SurfaceScope active inherit={false}><Host /></SurfaceScope>
        </SurfaceScope>,
    );
    assert.match(html, /hidden=""[^>]*data-active="false"[^>]*data-visible="false"/);
    assert.match(html, /<section data-active="true" data-visible="true">draft<\/section>/);
});
