import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_STATES } from '../../../../src/core/Preset/Preset.config';
import { PRESET_CASCADE_EDGES, PRESET_FIELD_CHILD, PRESET_LAYER_ORDER, presetStateSelector, retainsPresetFieldTypography,
    type Media } from '../../../../src/core/Preset/PresetCss';
import { emitPresetSurface, escapePresetCssIdentifier } from '../../../../src/core/Preset/PresetSurfaceCss';
import type { PresetSlot } from '../../../../src/core/Preset/PresetPlan';
import { compiledPresetClass, presetFallbackMarkers, presetMarkerName, presetSlotKey, programSlots, presetStylesRootClass,
    type CompiledProgramEntry } from '../../../../src/core/Preset/PresetPrograms';
import { createPresetSurfacePlan, type PresetSurfacePlan } from '../../../../src/core/Preset/SurfacePlan';
import { emitPresetStyles } from '../../../../tools/utilities/preset-css';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';

const media: Media = { d: '(min-width: 1200px)', m: '(max-width: 699px)', t: '(min-width: 700px) and (max-width: 1199px)' };
type ReferenceInput = Parameters<typeof emitPresetStyles>[0];
type Rule = { selector: string; media?: string; declarations: [string, string][] };
type Write = { destination: string; property: string; value: string };

function program(id: string, slots: readonly PresetSlot[], kind?: 'whole' | 'surface'): CompiledProgramEntry {
    const keys = slots.map(presetSlotKey).sort();
    return { id, anchor: keys[0]!, rest: keys.slice(1),
        ...(kind === 'whole' ? { whole: Object.fromEntries([...new Set(slots.map(slot => slot.tier))]
            .map(tier => [tier, slots.filter(slot => slot.tier === tier).length])) } : {}),
        ...(kind === 'surface' ? { surface: true as const } : {}) };
}

/** Parse only the shared emitter's line grammar, retaining the actual enclosing
 * media and nesting parent. This is a source oracle, not a browser CSS parser. */
function rules(css: string): Rule[] {
    const frames: { parent?: string; media?: string }[] = [];
    const result: Rule[] = [];
    for (const raw of css.split('\n')) {
        const line = raw.trim();
        if (!line || line.startsWith('/*') || line === PRESET_LAYER_ORDER.trim()) continue;
        if (line === '}') {
            assert.ok(frames.pop());
            continue;
        }
        if (line.endsWith('{')) {
            const header = line.slice(0, -1).trim();
            frames.push(header.startsWith('@media ') ? { media: header.slice(7) }
                : header.startsWith('@layer ') ? {} : { parent: header });
            continue;
        }
        const match = /^(.*?)\{(.*)\}$/.exec(line);
        assert.ok(match, line);
        const innerFrames = [...frames].reverse();
        const parent = innerFrames.find(frame => frame.parent)?.parent;
        result.push({
            selector: parent ? match[1]!.replaceAll('&', parent) : match[1]!,
            media: innerFrames.find(frame => frame.media)?.media,
            declarations: match[2]!.split(';').filter(Boolean).map(declaration => {
                const separator = declaration.indexOf(':');
                return [declaration.slice(0, separator), declaration.slice(separator + 1)];
            }),
        });
    }
    assert.equal(frames.length, 0);
    return result;
}

function reference(plan: PresetSurfacePlan, overrides: Partial<ReferenceInput> = {}): string {
    const declarations: ReferenceInput['declarations'] = new Map();
    for (const entry of plan.programs) {
        if (entry.whole || entry.surface) continue;
        for (const slot of programSlots(entry.anchor, entry)) {
            const key = slot.band + ':' + slot.tier + ':' + slot.property;
            const values = declarations.get(key) ?? new Map<string, string[]>();
            values.set(slot.value, [...values.get(slot.value) ?? [], entry.id]);
            declarations.set(key, values);
        }
    }
    return emitPresetStyles({ version: plan.version, media, broadcast: new Set(plan.fallback
        .filter(slot => slot.band === 'a').map(slot => slot.tier + '\u001f' + slot.property)),
    blocks: new Map(), declarations, fieldTokens: new Map(), ...overrides });
}

function selectedRules(css: string, plan: PresetSurfacePlan, legacy: boolean): Rule[] {
    const selected = new Set([...plan.programs.map(entry => compiledPresetClass(entry.id, plan.target)),
        ...plan.fallback.map(slot => slot.marker)]);
    return rules(css).filter(rule => legacy
        ? [...rule.selector.matchAll(/\.([\w-]+)/g)].some(match => selected.has(match[1]!))
        : rule.selector.includes('.' + plan.className));
}

function execution(matching: readonly Rule[], band: keyof Media | 'gap', states: readonly string[]): Write[] {
    const tokens = new Map(matching.flatMap(rule => rule.declarations.filter(([property]) => property.startsWith('--ui-field-token-'))));
    const result: Write[] = [];
    for (const rule of matching) {
        if (rule.media && (band === 'gap' || rule.media !== media[band])) continue;
        const state = PRESET_STATES.find(name => rule.selector.includes(':where(' + presetStateSelector(name) + ')'));
        if (state && !states.includes(state)) continue;
        for (const [property, value] of rule.declarations) {
            if (property.startsWith('--ui-field-token-')) continue;
            result.push({ destination: rule.selector.endsWith(PRESET_FIELD_CHILD) ? 'field' : 'root', property,
                value: value.replace(/var\((--ui-field-token-[^)]+)\)/g, (_, token) => {
                    assert.ok(tokens.has(token), 'Field token must be computed on its root');
                    return 'ROOT_COMPUTED(' + tokens.get(token) + ')';
                }) });
        }
    }
    return result;
}

function equivalent(plan: PresetSurfacePlan, oldCss: string) {
    const actual = emitPresetSurface(plan, 'ui_Preset', media);
    assert.ok(actual.startsWith(PRESET_LAYER_ORDER));
    assert.doesNotMatch(actual, /:global\(|&|AUTO-GENERATED/);
    assert.ok(rules(actual).every(rule => !rule.selector.startsWith('@')));
    const oldRules = selectedRules(oldCss, plan, true);
    const newRules = selectedRules(actual, plan, false);
    const states = [[], ...PRESET_STATES.map(state => [state]), ['selected', 'disabled']];
    for (const band of [...PRESET_BANDS, 'gap'] as const) for (const active of states) {
        const before = execution(oldRules, band, active).filter(row => !retainsPresetFieldTypography(plan.target, row.property));
        const after = execution(newRules, band, active);
        // Independent properties may share a rule; every property's write
        // sequence and every shorthand/longhand dependency must remain exact.
        for (const destination of ['root', 'field']) {
            const only = (rows: readonly Write[], properties: readonly string[]) => rows.filter(row =>
                row.destination === destination && properties.includes(row.property));
            for (const property of PRESET_PROPERTIES)
                assert.deepEqual(only(after, [property]), only(before, [property]), `${band}/${active}/${destination}/${property}`);
            for (const edge of PRESET_CASCADE_EDGES)
                assert.deepEqual(only(after, edge), only(before, edge), `${band}/${active}/${destination}/${edge}`);
        }
    }
    return actual;
}

test('flat complete emission preserves property programs, states and selected fallback lanes', () => {
    const entries = [
        program('aaaaaaaa', [
            { band: 'a', tier: 'base', property: 'color', value: 'blue' },
            { band: 'd', tier: 'base', property: 'padding', value: '4px' },
            { band: 'm', tier: 'base', property: 'padding-left', value: '8px' },
        ]),
        program('bbbbbbbb', [
            { band: 'a', tier: 'explicit_hover', property: 'border', value: '1px solid red' },
            { band: 't', tier: 'disabled', property: 'font-size', value: '12px' },
            { band: 'a', tier: 'selected', property: 'opacity', value: '0.5' },
        ]),
    ];
    for (const target of ['root', 'field'] as const) {
        const markers = [presetMarkerName('a', 'base', 'color', target),
            presetMarkerName('m', 'base', 'padding', target), presetMarkerName('t', 'disabled', 'font', target)];
        const plan = createPresetSurfacePlan(target, 'fixture', entries, markers);
        const css = equivalent(plan, reference(plan));
        assert.ok(css.includes('@media ' + media.m));
        assert.ok(!css.includes('--runtime-secret-value'));
    }
});

test('whole and surface mixed bands expand complete tiers before compressing equal bands', () => {
    for (const kind of ['whole', 'surface'] as const) for (const target of ['root', 'field'] as const) {
        const entry = program('cccccccc', [
            { band: 'a', tier: 'base', property: 'padding-left', value: '8px' },
            { band: 'm', tier: 'base', property: 'padding', value: '4px' },
            { band: 'a', tier: 'hover', property: 'color', value: 'red' },
            { band: 'a', tier: 'explicit_disabled', property: 'opacity', value: '0.4' },
        ], kind);
        const plan = createPresetSurfacePlan(target, 'fixture', [entry], []);
        const blocks: ReferenceInput['blocks'] = new Map([
            [target + ':base:d', new Map([['d', { ids: [entry.id], values: new Map([['padding-left', '8px']]) }]])],
            [target + ':base:m', new Map([['m', { ids: [entry.id], values: new Map([['padding', '4px'], ['padding-left', '8px']]) }]])],
            [target + ':base:t', new Map([['t', { ids: [entry.id], values: new Map([['padding-left', '8px']]) }]])],
            [target + ':hover:a', new Map([['hover', { ids: [entry.id], values: new Map([['color', 'red']]) }]])],
            [target + ':explicit_disabled:a', new Map([['disabled', { ids: [entry.id], values: new Map([['opacity', '0.4']]) }]])],
        ]);
        const css = equivalent(plan, reference(plan, { blocks }));
        const gap = execution(selectedRules(css, plan, false), 'gap', []);
        assert.ok(!gap.some(row => row.property === 'padding-left'), 'Mixed complete tiers keep the existing fractional media gap');
    }
});

test('field var transport stays on root across complete and independent programs', () => {
    const whole = program('dddddddd', [
        { band: 'a', tier: 'base', property: 'color', value: 'var(--accent)' },
        { band: 'a', tier: 'base', property: 'opacity', value: '0.5' },
    ], 'whole');
    const partial = program('eeeeeeee', [
        { band: 'm', tier: 'explicit_hover', property: 'border', value: '1px solid var(--line)' },
    ]);
    const plan = createPresetSurfacePlan('field', 'fixture', [whole, partial], []);
    const blocks: ReferenceInput['blocks'] = new Map([
        ['field:base:a', new Map([['base', { ids: [whole.id], values: new Map([['color', 'var(--accent)'], ['opacity', '0.5']]) }]])],
    ]);
    const fieldTokens = new Map([
        ['var(--accent)', { id: 'accent', programs: new Set([whole.id]) }],
        ['1px solid var(--line)', { id: 'line', programs: new Set([partial.id]) }],
    ]);
    const css = equivalent(plan, reference(plan, { blocks, fieldTokens }));
    const tokenRules = rules(css).filter(rule => rule.declarations.some(([property]) => property.startsWith('--ui-field-token-')));
    assert.equal(tokenRules.length, 1);
    assert.equal(tokenRules[0]!.selector, '.ui_Preset.ui_Field.' + plan.className);
    assert.ok(!tokenRules[0]!.media);
    assert.ok(tokenRules[0]!.declarations.some(([, value]) => value === 'var(--accent)'));
    assert.ok(tokenRules[0]!.declarations.some(([, value]) => value === '1px solid var(--line)'));
});

test('CSS-wide expanded fallback remains banded and invalid-at-computed-value winners stay last', () => {
    const entry = program('ffffffff', [{ band: 'a', tier: 'base', property: 'color', value: 'red' }]);
    for (const target of ['root', 'field'] as const) {
        const wide = presetFallbackMarkers({ band: 'a', tier: 'base', property: 'padding', value: 'initial' },
            target, { ['base\u001fpadding']: true }, true);
        const color = presetMarkerName('a', 'base', 'color', target);
        const plan = createPresetSurfacePlan(target, 'fixture', [entry], [...wide, color]);
        const css = equivalent(plan, reference(plan));
        assert.equal(plan.fallback.filter(slot => slot.property === 'padding').length, 3);
        const selected = selectedRules(css, plan, false);
        assert.ok(!execution(selected, 'gap', []).some(row => row.property === 'padding'));
        const colorWrites = execution(selected, 'd', []).filter(row => row.property === 'color');
        assert.equal(colorWrites.at(-1)!.value, 'var(--' + color + ')');
    }
});

test('runtime selector identifiers are escaped during SSR and preserve class specificity', () => {
    assert.equal(escapePresetCssIdentifier('1name:part'), '\\31 name\\:part');
    assert.equal(escapePresetCssIdentifier('-1'), '-\\31 ');
    assert.equal(escapePresetCssIdentifier('-'), '\\-');
    assert.equal(escapePresetCssIdentifier('a\0b\nb'), 'a\uFFFDb\\a b');
    const entry = program('gggggggg', [{ band: 'a', tier: 'base', property: 'opacity', value: '0.5' }]);
    for (const target of ['root', 'field'] as const) {
        const plan = createPresetSurfacePlan(target, 'fixture', [entry], []);
        const css = emitPresetSurface(plan, '1root:name', media);
        const expected = '.\\31 root\\:name' + (target === 'field' ? '.ui_Field' : '') + '.' + plan.className;
        assert.ok(css.includes(expected + '{opacity:0.5;}'));
        assert.doesNotMatch(css, /:global\(|&/);
    }
});

test('resource roots use actual CSS version independently of scoped proof class hashes', () => {
    const actualVersion = '0123456789ab', compiledVersion = 'abcdefabcdef';
    const canonical = { ui_Preset: 'duScopedProof', ['Version_' + actualVersion]: 'duVersionProof' };
    const surface = { ui_Preset: 'dpcDifferentProof', ['Version_' + actualVersion]: 'dpcVersionProof' };
    const root = presetStylesRootClass(surface, compiledVersion, 'surface');
    assert.equal(root, 'duPS_' + actualVersion);
    assert.equal(presetStylesRootClass(canonical, compiledVersion, 'canonical'), 'duPC_' + actualVersion);
    const plan = createPresetSurfacePlan('field', compiledVersion, [], [presetMarkerName('m', 'base', 'color', 'field')]);
    const css = emitPresetSurface(plan, root, media);
    assert.ok(css.includes('.' + root + '.ui_Field.' + plan.className + ' > :where([data-ui-preset-field]){color:'));
    assert.doesNotMatch(css, /dpcDifferentProof|duScopedProof|:global\(|&/);
    assert.equal(css, emitPresetSurface(plan, presetStylesRootClass({ ...surface, ui_Preset: 'anotherProofHash' }, compiledVersion, 'surface'), media));
});

test('field partition filters complete bodies after full band compression and leaves root delivery intact', () => {
    const entry = program('hhhhhhhh', [
        { band: 'a', tier: 'base', property: 'width', value: '32px' },
        { band: 'd', tier: 'base', property: 'font-size', value: 'var(--size-d)' },
        { band: 'm', tier: 'base', property: 'font-size', value: 'var(--size-m)' },
        { band: 't', tier: 'base', property: 'font-size', value: 'var(--size-t)' },
    ], 'whole');
    for (const target of ['root', 'field'] as const) {
        const plan = createPresetSurfacePlan(target, 'fixture', [entry], [presetMarkerName('a', 'explicit', 'line-height', target)]);
        const blocks: ReferenceInput['blocks'] = new Map(PRESET_BANDS.map(band => [target + ':base:' + band,
            new Map([[band, { ids: [entry.id], values: new Map([['width', '32px'], ['font-size', 'var(--size-' + band + ')']]) }]])]));
        const fieldTokens = new Map(PRESET_BANDS.map(band => ['var(--size-' + band + ')', { id: band, programs: new Set([entry.id]) }]));
        const full = reference(plan, { blocks, fieldTokens });
        const css = equivalent(plan, full);
        const delivered = selectedRules(css, plan, false);
        assert.ok(!execution(delivered, 'gap', []).some(row => row.property === 'width'),
            'Removing typography must not compress the complete mixed-band width to all-band');
        for (const band of PRESET_BANDS)
            assert.ok(execution(delivered, band, []).some(row => row.property === 'width' && row.value === '32px'));
        if (target === 'field') {
            assert.doesNotMatch(css, /font-size|line-height|--ui-field-token-|--size-[dmt]/);
            const staticCss = reference(plan, { blocks, fieldTokens, fallback: 'field-typography' });
            for (const band of PRESET_BANDS) {
                const staticWrites = execution(selectedRules(staticCss, plan, true), band, []);
                const original = execution(selectedRules(full, plan, true), band, []);
                assert.deepEqual(staticWrites.filter(row => retainsPresetFieldTypography(target, row.property)),
                    original.filter(row => retainsPresetFieldTypography(target, row.property)));
            }
        } else {
            assert.ok(css.includes('font-size:var(--size-d)'));
            assert.ok(css.includes('line-height:var(--' + plan.fallback[0]!.marker + ')'));
        }
    }
});

test('field typography-only programs and fallback do not create resource token variables', () => {
    const entry = program('iiiiiiii', [{ band: 'a', tier: 'base', property: 'font-family', value: 'var(--family)' }]);
    const plan = createPresetSurfacePlan('field', 'fixture', [entry], [presetMarkerName('m', 'hover', 'font', 'field')]);
    assert.equal(emitPresetSurface(plan, 'ui_Preset', media), PRESET_LAYER_ORDER + '@layer ui.utilities {\n}\n');
    const root = createPresetSurfacePlan('root', 'fixture', [entry], [presetMarkerName('m', 'hover', 'font', 'root')]);
    assert.ok(emitPresetSurface(root, 'ui_Preset', media).includes('font-family:var(--family)'));
    assert.ok(emitPresetSurface(root, 'ui_Preset', media).includes('font:var(--' + root.fallback[0]!.marker + ')'));
});

/** Execute the real resolver and public facade against this compiler's tiny
 * generated fixture. No shared generated module or runtime engine is replaced. */
async function fixtureResolvers(output: ReturnType<ReturnType<typeof createPresetCompiler>['render']>) {
    const javascript = (source: string) => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText).toString('base64');
    const generated = javascript(output.ts);
    const resolverFile = new URL('../../../../src/core/Preset/PresetResolver.ts', import.meta.url);
    const resolverSource = readFileSync(resolverFile, 'utf8').replace(/from '((?:\.|#frontend-generated\/)[^']+)'/g,
        (_, specifier: string) => 'from ' + JSON.stringify(specifier === '#frontend-generated/Preset/Preset.generated' ? generated : new URL(specifier, resolverFile).href));
    const resolver = javascript(resolverSource);
    const proof = { ui_Preset: 'actual-fixture-proof', Fallback_3: 'schema', ['Version_' + output.version]: 'version' };
    const facadeSource = readFileSync(new URL('../../../../src/core/Preset/Preset.ts', import.meta.url), 'utf8')
        // This data-URL fixture executes resolution only; actual CSS delivery
        // belongs to the JS-owner regression and Next browser acceptance.
        .replace(/^import '\.\/(?:du|dpu)\.g\.css';\r?\n/gm, '')
        .replace("from './PresetResolver'", 'from ' + JSON.stringify(resolver))
        .replace("import styles from '#frontend-generated/Preset/du.g.module.css';", 'const styles = ' + JSON.stringify(proof) + ';');
    const engine = await import(resolver) as typeof import('../../../../src/core/Preset/PresetResolver');
    const facade = await import(javascript(facadeSource)) as { resolve:
        (input: object, options?: { target?: 'root' | 'field' }) => ReturnType<typeof engine.resolveCanonicalPresetProps> };
    return { engine, facade, proof };
}

test('opposite-target public composition preserves global block order when the first group member is unselected', async () => {
    const compiler = createPresetCompiler();
    const first = { gap: 1, states: { disabled: { opacity: 0.4 } } };
    const middle = { gap: 2, states: { disabled: { opacity: 0.5 } } };
    const last = { gap: 3, states: { disabled: { opacity: 0.4 } } };
    for (const props of [first, middle, last]) compiler.collect({ tiers: ['base'], props, complete: true });
    const output = compiler.render(starterFrontend.responsive);
    const { engine, facade, proof } = await fixtureResolvers(output);
    for (const target of ['root', 'field'] as const) {
        const a = facade.resolve({ preset: last }, { target });
        const b = facade.resolve({ preset: middle }, { target });
        const unknown = facade.resolve({ cursor: 'var(--block-order-unknown)' }, { target });
        const compose = (classes: readonly string[]) => engine.resolveComponentPresetProps({ className: classes.join(' '),
            style: { ...a.style, ...b.style, ...unknown.style } }, { target: target === 'field' ? 'root' : 'field' }, proof);
        const plan = compose([a.className, b.className, unknown.className]).resource!.surfaces.find(surface => surface.target === target)!;
        assert.equal(plan.programs.length, 2, 'The first globally ordered whole program is not selected');
        assert.ok(plan.programs.every(entry => entry.order?.length));
        const staticWrites = execution(selectedRules(output.canonicalCss, plan, true), 'd', ['disabled']).filter(write => write.property === 'opacity');
        assert.deepEqual(staticWrites.map(write => write.value), ['0.4', '0.5'], 'The unselected first representative fixes static group order');
        const resource = emitPresetSurface(plan, 'fixture-root', media);
        assert.deepEqual(execution(selectedRules(resource, plan, false), 'd', ['disabled']).filter(write => write.property === 'opacity'), staticWrites);
        const reversed = compose([b.className, a.className, unknown.className]).resource!.surfaces.find(surface => surface.target === target)!;
        assert.equal(emitPresetSurface(reversed, 'fixture-root', media), resource, 'Input class order cannot reorder static block groups');
        const withoutOrder = { ...plan, programs: plan.programs.map(({ order: _order, ...entry }) => entry) };
        const previous = execution(selectedRules(emitPresetSurface(withoutOrder, 'fixture-root', media), plan, false), 'd', ['disabled']);
        assert.deepEqual(previous.filter(write => write.property === 'opacity').map(write => write.value), ['0.5', '0.4'],
            'This fixture distinguishes subset order from the original global group order');
    }
});
