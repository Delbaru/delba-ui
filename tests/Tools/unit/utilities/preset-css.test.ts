import assert from 'node:assert/strict';
import test from 'node:test';
import {
    emitOrderedDeclarations, emitPresetBlock, presetDeliverySelector, presetFieldValue,
    presetPropertyPhases, presetStateSelector, presetTargetSelector, presetWithState,
    PRESET_CASCADE_EDGES, PRESET_LAYER_ORDER, PRESET_RETAINED_FIELD_TYPOGRAPHY, retainsPresetFieldTypography,
} from '../../../../src/core/Preset/PresetCss';
import { PRESET_TIERS } from '../../../../src/core/Preset/Preset.config';
import { presetRootClass, presetVariableSlot, PRESET_FALLBACK_SCHEMA } from '../../../../src/core/Preset/PresetPrograms';
import * as compilerCss from '../../../../tools/utilities/preset-css';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';

const media = { d: '(min-width: 1024px)', m: '(max-width: 767px)', t: '(min-width: 768px) and (max-width: 1023px)' };

function emitterFixture(): Parameters<typeof compilerCss.emitPresetStyles>[0] {
    return {
        version: 'fixture123',
        media,
        broadcast: new Set(['base\u001fcolor', 'explicit_hover\u001fpadding', 'disabled\u001fborder']),
        blocks: new Map([
            ['root:base:a', new Map([
                ['first', { ids: ['bbbbbbbb', 'aaaaaaaa'], values: new Map([['padding', '4px'], ['padding-left', '8px'], ['color', 'var(--text)']]) }],
                ['second', { ids: ['cccccccc'], values: new Map([['opacity', '0.5']]) }],
            ])],
            ['field:hover:m', new Map([
                ['third', { ids: ['dddddddd'], values: new Map([['border', '1px solid red'], ['color', 'blue'], ['opacity', '0.7']]) }],
            ])],
            ['root:explicit_disabled:t', new Map([
                ['fourth', { ids: ['eeeeeeee'], values: new Map([['display', 'none']]) }],
            ])],
        ]),
        declarations: new Map([
            ['a:base:color', new Map([['blue', ['bbbbbbbb']], ['red', ['aaaaaaaa']]])],
            ['d:base:padding', new Map([['4px', ['aaaaaaaa']]])],
            ['m:base:padding-left', new Map([['8px', ['aaaaaaaa']]])],
            ['a:explicit_hover:border', new Map([['1px solid red', ['dddddddd']]])],
            ['t:disabled:font', new Map([['inherit', ['eeeeeeee']]])],
        ]),
        fieldTokens: new Map([
            ['1px solid red', { id: 'border', programs: new Set(['dddddddd']) }],
            ['blue', { id: 'color', programs: new Set(['dddddddd', 'bbbbbbbb']) }],
            ['unused', { id: 'empty', programs: new Set<string>() }],
        ]),
        aliases: new Map([
            ['duR_aaaaaaaa', ['aliasB', 'aliasA']],
            ['duR_bbbbbbbb', ['aliasA']],
            ['duF_dddddddd', ['fieldAlias']],
        ]),
    };
}

test('static delivery uses disjoint deterministic global anchors and preserves tier ordering', () => {
    const empty = compilerCss.emitPresetStyles({ version: 'empty', media, broadcast: new Set(), blocks: new Map(), declarations: new Map(), fieldTokens: new Map() });
    const mixed = compilerCss.emitPresetStyles(emitterFixture());
    for (const css of [empty, mixed]) {
        assert.ok(css.indexOf(PRESET_LAYER_ORDER) < css.indexOf('@layer ui.utilities {'));
        assert.ok(css.includes(PRESET_LAYER_ORDER));
    }
    const root = '.' + presetRootClass('fixture123', 'canonical');
    const surfaceRoot = '.' + presetRootClass('fixture123', 'surface');
    const sparse = compilerCss.emitPresetStyles({ ...emitterFixture(), fallback: 'field-typography' });
    assert.notEqual(root, surfaceRoot);
    assert.ok(mixed.includes(root + '{\n'));
    assert.ok(sparse.includes(surfaceRoot + '{\n'));
    assert.ok(!mixed.includes(surfaceRoot));
    assert.ok(!sparse.includes(root));
    assert.doesNotMatch(mixed + sparse, /:global\(|\.ui_Preset|\.Version_|--ui-preset-(?:anchor-proof|version|fallback-schema)/);
    const tiers = [...mixed.matchAll(new RegExp('^\\' + root + '(?:\\:where\\(.*\\))?\\{$', 'gm'))];
    assert.equal(tiers.length, PRESET_TIERS.length);
    assert.ok(mixed.indexOf('padding:4px;') < mixed.indexOf('padding-left:8px;'));
});

test('proof modules export only local capability classes without localizing global dependencies', () => {
    const proof = compilerCss.emitPresetStylesProof({ version: '0123456789ab' });
    assert.equal(proof,
        '.ui_Preset{--ui-preset-anchor-proof:1;}\n.' + PRESET_FALLBACK_SCHEMA + '{--ui-preset-fallback-schema:3;}\n' +
        '.Version_0123456789ab{--ui-preset-version:1;}\n');
    assert.doesNotMatch(proof, /duP[CS]_|:global\(|@layer|@import/);
});

test('tools and runtime share dependency topology and ordered emission', () => {
    assert.equal(compilerCss.emitOrderedDeclarations, emitOrderedDeclarations);
    assert.equal(compilerCss.presetPropertyPhases, presetPropertyPhases);
    const rows = [
        { selector: '.first', property: 'color', value: 'red' },
        { selector: '.second', property: 'color', value: 'blue' },
        { selector: '.second', property: 'opacity', value: '0.5' },
        { selector: '.first', property: 'opacity', value: '1' },
    ] as const;
    assert.equal(emitOrderedDeclarations(rows), '.first{color:red;}\n.second{color:blue;}\n.second{opacity:0.5;}\n.first{opacity:1;}\n');
});

test('shared selectors support module and delivered global syntax without changing specificity', () => {
    const aliases = new Map([['a', ['c', 'b']], ['b', ['c']]]);
    assert.equal(presetDeliverySelector(['a', 'b'], aliases), ':is(:global(.a),:global(.b),:global(.c))');
    assert.equal(presetDeliverySelector(['a', 'b'], aliases, 'global'), ':is(.a,.b,.c)');
    assert.equal(presetTargetSelector('field', '.surface'), '.surface:global(.ui_Field)');
    assert.equal(presetTargetSelector('field', '.surface', 'global'), '.surface.ui_Field');
    assert.equal(presetTargetSelector('root', '.surface', 'global'), '.surface');
    assert.equal(presetStateSelector('explicit_hover'), presetStateSelector('hover'));
    assert.equal(presetWithState('.surface', presetStateSelector('base')), '.surface');
    assert.equal(presetWithState('.surface', presetStateSelector('explicit')), '.surface');
    assert.ok(presetWithState('.surface', presetStateSelector('disabled')).startsWith('.surface:where(:is(:disabled,'));
});

test('whole field programs compute tokens on root and preserve child declaration order', () => {
    const tokens = new Map([['var(--accent)', { id: 'accent', programs: new Set(['token']) }]]);
    const values = new Map([['opacity', '0.5'], ['color', 'var(--accent)'], ['padding-left', '8px'], ['padding', '4px']]);
    assert.equal(presetFieldValue('color', 'var(--accent)', tokens), 'var(--ui-field-token-accent)');
    assert.equal(presetFieldValue('opacity', 'var(--accent)', tokens), 'var(--accent)');
    assert.equal(emitPresetBlock('.surface', 'field', values, tokens), '.surface{opacity:0.5;}\n.surface > :where([data-ui-preset-field]){padding:4px;padding-left:8px;color:var(--ui-field-token-accent);}\n');
    assert.equal(emitPresetBlock('.surface', 'root', values, tokens), '.surface{padding:4px;padding-left:8px;color:var(--accent);opacity:0.5;}\n');
});

test('retained field typography is a closed physical group while root stays unpartitioned', () => {
    assert.deepEqual([...PRESET_RETAINED_FIELD_TYPOGRAPHY].sort(),
        ['font', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'line-height', 'text-transform'].sort());
    for (const property of PRESET_RETAINED_FIELD_TYPOGRAPHY) {
        assert.ok(retainsPresetFieldTypography('field', property));
        assert.equal(retainsPresetFieldTypography('root', property), false);
    }
    for (const [before, after] of PRESET_CASCADE_EDGES)
        assert.equal(retainsPresetFieldTypography('field', before), retainsPresetFieldTypography('field', after));
    for (const property of ['color', 'text-align', 'white-space', 'padding'])
        assert.equal(retainsPresetFieldTypography('field', property), false);
});

test('component static fallback keeps only field typography and leaves compiled rules intact', () => {
    const input = emitterFixture();
    input.broadcast = new Set(['base\u001ffont-size', 'explicit\u001ffont', 'base\u001fcolor']);
    input.declarations.set('a:base:font-family', new Map([['var(--family)', ['ffffffff']]]));
    const full = compilerCss.emitPresetStyles(input);
    const sparse = compilerCss.emitPresetStyles({ ...input, fallback: 'field-typography' });
    const markerPattern = /var\(--(duv[RF][0-9a-z]+)\)/g;
    const fullMarkers = [...full.matchAll(markerPattern)].map(match => match[1]!);
    const sparseMarkers = [...sparse.matchAll(markerPattern)].map(match => match[1]!);
    const retained = fullMarkers.filter(marker => {
        const slot = presetVariableSlot('--' + marker, '', 'field');
        return slot && retainsPresetFieldTypography('field', slot.property);
    });
    assert.deepEqual(sparseMarkers, retained);
    assert.equal(sparseMarkers.length, PRESET_TIERS.length * 3 * PRESET_RETAINED_FIELD_TYPOGRAPHY.length + 2);
    // No source re-grouping of whole blocks or compiled declaration selectors.
    const compiled = (css: string) => css.replaceAll(presetRootClass(input.version, 'surface'), presetRootClass(input.version, 'canonical'))
        .split('\n').filter(line => line.endsWith('}') && line.includes('{') && !line.includes('var(--duv'));
    assert.deepEqual(compiled(sparse), compiled(full));
    assert.ok(sparse.includes('font-family:var(--family)'));
    assert.equal([...compilerCss.emitPresetStyles({ ...input, fallback: false }).matchAll(markerPattern)].length, 0);
});

test('compiler proofs share one typography owner before disjoint canonical and component leaves', () => {
    const compiler = createPresetCompiler();
    compiler.collect({ tiers: ['base', 'explicit'], props: { color: 'var(--component-color)', font_weight: 600, p: 8 } });
    const output = compiler.render(starterFrontend.responsive);
    const markers = [...output.css.matchAll(/var\(--(duv[RF][0-9a-z]+)\)/g)].map(match => match[1]!);
    assert.ok(markers.length >= PRESET_TIERS.length * 3 * PRESET_RETAINED_FIELD_TYPOGRAPHY.length);
    for (const marker of markers) {
        const slot = presetVariableSlot('--' + marker, '', 'field');
        assert.ok(slot && retainsPresetFieldTypography('field', slot.property));
    }
    assert.ok(output.canonicalCss.includes('var(--duvR'), 'The pure-only canonical leaf retains root fallback');
    assert.doesNotMatch(output.componentCss, /var\(--duv[RF]/, 'The sparse leaf has no fallback lanes');
    for (const entry of output.entries) for (const target of ['R', 'F']) {
        const token = 'du' + target + '_' + entry.id;
        assert.equal((output.css + output.componentCss).includes(token), (output.css + output.canonicalCss).includes(token), 'Static admission tokens remain available in both paths');
    }
    assert.ok(output.componentCssModule.includes('.Version_' + output.version));
    assert.equal(output.cssModule, output.componentCssModule);
    assert.doesNotMatch(output.cssModule, /@import/);
});


test('native state dictionary projects snake case tokens without inherited or legacy names', () => {
    assert.match(presetStateSelector('focus_within'), /:focus-within/);
    assert.match(presetStateSelector('explicit_focus_visible'), /state~="focus_visible"/);
    for (const old of ['focusWithin', 'focusVisible', 'constructor', 'toString', '__proto__'])
        assert.equal(presetStateSelector(old), '');
});

test('focus and wrapping props compile into real CSS for root and control surfaces', () => {
    const compiler = createPresetCompiler();
    compiler.collect({
        tiers: ['base', 'explicit'],
        props: {
            white_space: 'normal',
            text_wrap: 'pretty',
            overflow_wrap: 'break_word',
            text_decoration: 'none',
            states: {
                focus_visible: {
                    outline: '2px solid red',
                    outline_offset: [-4, null, 2],
                },
            },
        },
    });
    const output = compiler.render(starterFrontend.responsive);
    const css = output.css + output.canonicalCss;
    for (const declaration of [
        'text-wrap:pretty;',
        'overflow-wrap:break-word;',
        'text-decoration:none;',
        'outline:2px solid red;',
        'outline-offset:calc(var(--rpx) * -4);',
        'outline-offset:calc(var(--rpx) * 2);',
    ]) assert.ok(css.includes(declaration), declaration);
    assert.ok(css.includes(':focus-visible'));
    const phases = presetPropertyPhases();
    assert.ok(
        phases.findIndex(phase => phase.includes('white-space')) <
            phases.findIndex(phase => phase.includes('text-wrap')),
        'white-space shorthand must precede text-wrap even after compiler phase grouping',
    );
    const field = emitPresetBlock('.field', 'field', new Map([
        ['outline', '2px solid red'],
        ['outline-offset', 'calc(var(--rpx) * -4)'],
        ['text-decoration', 'none'],
        ['overflow-wrap', 'anywhere'],
        ['text-wrap', 'pretty'],
    ]), new Map());
    assert.equal(field, '.field > :where([data-ui-preset-field]){outline:2px solid red;outline-offset:calc(var(--rpx) * -4);text-decoration:none;overflow-wrap:anywhere;text-wrap:pretty;}\n');
});
