import assert from 'node:assert/strict';
import test from 'node:test';
import { emitPresetStyles } from '../../../../tools/utilities/preset-css';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';
import { PRESET_LAYER_ORDER, retainsPresetFieldTypography } from '../../../../src/core/Preset/PresetCss';
import { compiledPresetClass, presetRootClass, programSlots } from '../../../../src/core/Preset/PresetPrograms';

type Row = { selector: string; media?: string; property: string; value: string };
/** Read the emitter's flat line grammar, expanding only its nesting parent. */
function rows(css: string): Row[] {
    const stack: { parent?: string; media?: string }[] = [], result: Row[] = [];
    for (const raw of css.split('\n')) {
        const line = raw.trim();
        if (!line || line.startsWith('/*') || line === PRESET_LAYER_ORDER.trim()) continue;
        if (line === '}') { assert.ok(stack.pop()); continue; }
        if (line.endsWith('{')) {
            const header = line.slice(0, -1);
            stack.push(header.startsWith('@media ') ? { media: header.slice(7) }
                : header.startsWith('@layer ') ? {} : { parent: header });
            continue;
        }
        const rule = /^(.*?)\{(.*)\}$/.exec(line);
        assert.ok(rule, line);
        const frames = [...stack].reverse();
        const parent = frames.find(frame => frame.parent)?.parent;
        const selector = parent ? rule[1]!.replaceAll('&', parent) : rule[1]!;
        for (const declaration of rule[2]!.split(';').filter(Boolean)) {
            const colon = declaration.indexOf(':');
            result.push({ selector, media: frames.find(frame => frame.media)?.media,
                property: declaration.slice(0, colon), value: declaration.slice(colon + 1) });
        }
    }
    assert.equal(stack.length, 0);
    return result;
}

function fixture(): Parameters<typeof emitPresetStyles>[0] {
    return { version: '0123456789ab',
        media: { d: '(min-width:1024px)', m: '(max-width:767px)', t: '(min-width:768px) and (max-width:1023px)' },
        broadcast: new Set(['base\u001ffont-size', 'explicit\u001ffont']),
        blocks: new Map([
            ['field:base:a', new Map([['first', { ids: ['aaaaaaaa'], values: new Map([
                ['width', 'var(--shared)'], ['font-size', 'var(--shared)'], ['font-weight', '600'], ['color', 'red'],
            ]) }]])],
            ['field:hover:m', new Map([['hover', { ids: ['bbbbbbbb'], values: new Map([
                ['font', 'italic 14px serif'], ['font-size', '19px'], ['padding', '8px'],
            ]) }]])],
        ]),
        declarations: new Map([
            ['a:explicit:font', new Map([['12px serif', ['cccccccc']]])],
            ['m:explicit:font-size', new Map([['21px', ['dddddddd']]])],
            ['t:disabled:font-family', new Map([['var(--family)', ['eeeeeeee']]])],
            ['a:explicit:padding', new Map([['var(--shared)', ['zzzzzzzz']], ['var(--width)', ['wwwwwwww']]])],
        ]),
        fieldTokens: new Map([
            ['var(--shared)', { id: 'shared', programs: new Set(['aaaaaaaa', 'zzzzzzzz']) }],
            ['var(--family)', { id: 'family', programs: new Set(['eeeeeeee']) }],
            ['var(--width)', { id: 'width', programs: new Set(['wwwwwwww']) }],
        ]),
        aliases: new Map([['duF_zzzzzzzz', ['duF_aliasWID']]]),
    };
}

test('one shared typography owner keeps the exact canonical ordered transcript and specificity', () => {
    const input = fixture();
    const original = rows(emitPresetStyles(input));
    const shared = emitPresetStyles({ ...input, partition: 'field-typography' });
    const canonical = emitPresetStyles({ ...input, partition: 'remaining' });
    const surface = emitPresetStyles({ ...input, partition: 'remaining', mode: 'surface', fallback: false });
    const canonicalRoot = '.' + presetRootClass(input.version, 'canonical');
    const sharedRoot = ':is(' + canonicalRoot + ',.' + presetRootClass(input.version, 'surface') + ')';
    const commonTokens = new Set(['--ui-field-token-shared', '--ui-field-token-family']);
    const expected = original.filter(row => row.selector.includes('.ui_Field') &&
        (retainsPresetFieldTypography('field', row.property) || commonTokens.has(row.property)));
    const actual = rows(shared).map(row => ({ ...row, selector: row.selector.replaceAll(sharedRoot, canonicalRoot) }));
    assert.deepEqual(actual, expected, 'Whole blocks, tier/band phases, shorthand order and fallbacks keep their original sequence');
    for (const row of rows(shared)) {
        assert.ok(row.selector.startsWith(sharedRoot));
        assert.ok(row.selector.includes('.ui_Field'));
        // :is(one class, one class) has the original single-class specificity.
        // The exact normalized selector transcript above preserves every other
        // class and zero-specificity state/child test, including alias lists.
        assert.equal(row.selector.split(sharedRoot).length, 2);
        assert.ok(retainsPresetFieldTypography('field', row.property) || commonTokens.has(row.property));
    }
    for (const leaf of [canonical, surface]) for (const row of rows(leaf))
        assert.ok(!row.selector.includes('.ui_Field') || !retainsPresetFieldTypography('field', row.property),
            'No canonical or surface leaf can independently activate shared field typography');
    assert.ok(rows(canonical).some(row => !row.selector.includes('.ui_Field') && row.property === 'font-size'),
        'Root typography stays in its original independent delivery group');
});

test('a typography transport shared with padding retains all original program and alias consumers exactly once', () => {
    const input = fixture();
    const common = rows(emitPresetStyles({ ...input, partition: 'field-typography' }));
    const shared = common.filter(row => row.property === '--ui-field-token-shared');
    assert.equal(shared.length, 1);
    assert.ok(shared[0]!.selector.includes('.duF_zzzzzzzz'));
    assert.ok(shared[0]!.selector.includes('.duF_aliasWID'));
    for (const mode of ['canonical', 'surface'] as const) {
        const leaf = rows(emitPresetStyles({ ...input, partition: 'remaining', mode, fallback: mode === 'canonical' }));
        assert.equal(leaf.filter(row => row.property === '--ui-field-token-shared').length, 0);
        assert.equal(leaf.filter(row => row.property === '--ui-field-token-family').length, 0);
        assert.equal(leaf.filter(row => row.property === '--ui-field-token-width').length, 1);
        assert.ok(leaf.some(row => row.selector.includes('.duF_zzzzzzzz') && row.property === 'padding' &&
            row.value === 'var(--ui-field-token-shared)'));
    }
});

test('compiler partitions only after complete-tier compression, retaining original mixed bands in both leaves', () => {
    const compiler = createPresetCompiler();
    compiler.collect({ tiers: ['base'], complete: true, props: { w: 32, font_size: [13, 17, 19], font_weight: 600 } });
    const output = compiler.render(starterFrontend.responsive);
    const entry = output.entries.find(entry => entry.whole && programSlots(entry.anchor, entry)
        .some(slot => slot.property === 'width') && programSlots(entry.anchor, entry).some(slot => slot.property === 'font-size'))!;
    assert.ok(entry);
    const field = '.' + compiledPresetClass(entry.id, 'field');
    const typography = rows(output.css).filter(row => row.selector.includes(field) && row.property === 'font-weight');
    assert.equal(typography.length, 3);
    assert.ok(typography.every(row => row.media), 'Removing width must not compress shared typography to all-band');
    for (const leaf of [output.canonicalCss, output.componentCss]) {
        const width = rows(leaf).filter(row => row.selector.includes(field) && row.property === 'width');
        assert.equal(width.length, 3);
        assert.ok(width.every(row => row.media), 'Removing typography must not compress the remaining width to all-band');
    }
    assert.ok(entry.order?.length, 'Original global group ordinal remains compiler-owned metadata');
});
