import { readFileSync } from 'node:fs';
import { renderComponentStylesBridge } from '../../../../tools/utilities/preset-delivery';
import assert from 'node:assert/strict';
import test from 'node:test';
import { starterFrontend } from '../../../../tools/visual/starter';
import ts from 'typescript';
import { TYPOGRAPHY_FIELDS } from '../../../../src/core/base/typography';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_TIERS } from '../../../../src/core/Preset/Preset.config';
import { responsiveMedia } from '../../../../src/core/base/responsive-definition';
import { extractUtilityRules } from '../../../../tools/utilities/extract';
import { preparedClasses } from '../../../../src/core/Preset/PresetMatch';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { emitOrderedDeclarations, presetPropertyPhases, PRESET_CASCADE_EDGES } from '../../../../tools/utilities/preset-css';
import { PRESET_LAYER_ORDER, retainsPresetFieldTypography } from '../../../../src/core/Preset/PresetCss';
import { presetTierSlots, presetSlots } from '../../../../src/core/Preset/PresetPlan';
import { compiledPresetClass, compiledPresetId, PRESET_FALLBACK_SCHEMA, compactPresetClasses, expandPresetClass, presetBundleKey, presetFallbackMarkers, presetRootClass, selectPresetPrograms, presetValueKey, presetMarkerName, presetSlotKey, programSlots, presetVariableSlot } from '../../../../src/core/Preset/PresetPrograms';
import { resolveUtility } from '../../../../src/core/utilities/registry';

const fixture = [{ file: '/fixture/Button.tsx', text: `
import { frontend } from '@delba/frontend';
const presets = {
 quiet: { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)',
   states: { hover: { bg: 'var(--secondary-hover)' }, disabled: { opacity: 0.4 } } }
} satisfies frontend.preset.Map<frontend.button.Props>;
const element = <Button preset={presets.quiet} min_w={0} gap={12} />;
const finite = <Button gap={small ? 8 : 12} />;
` }];
const quiet = { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)' };
const hover = { bg: 'var(--secondary-hover)' };
const disabled = { opacity: 0.4 };
const compileFixture = () => {
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    return compiler.render(starterFrontend.responsive);
};

test('a compiled preset with states matches only its exact hover and disabled values', () => {
    const compiler = createPresetCompiler();
    const instance = { gap: 12 };
    const preset = { h: 32 };
    compiler.collect({
        tiers: ['explicit'], props: instance,
        surface: {
            preset: { ...preset, states: { hover, disabled } },
            target: 'root', nativeOnly: [], owner: '/fixture/Prepared.tsx',
        },
    });
    const { surfaces } = compiler.render(starterFrontend.responsive);
    const surface = Object.values(surfaces).flat().find(item => item?.presetStates.hover && item.presetStates.disabled);
    assert.ok(surface);
    const match = (opacity: number) => preparedClasses({
        surfaces, target: surface.target, omitted: surface.nativeOnly,
        preset, instance,
        authored: { states: { hover, disabled: { opacity } } },
    });
    assert.deepEqual(match(disabled.opacity), [compiledPresetClass(surface.id, surface.target)]);
    assert.equal(match(0.7), undefined);
});

test('source surfaces resolve known wrapper branches and preserve repeated finite bindings', () => {
    const surfaces: { props: Record<string, unknown>; surface: { preset: Record<string, unknown>; nativeOnly: readonly string[] } }[] = [];
    extractUtilityRules([{ file: '/fixture/Surface.tsx', text: `
      import { frontend } from '@delba/frontend';
      function Native(props) { return frontend.preset.resolve(props, { defaults: { gap: 4 }, nativeOnly: ['rows'] }); }
      const presets = { first: { p: 4 }, second: { p: 8 } };
      function Wrapper({ preset, ...props }) { return <Native preset={preset ? presets[preset] : undefined} {...props} />; }
      const colors = ['red', 'blue'];
      const token = colors[index];
      const border = '1px solid ' + token;
      const plain = <Wrapper gap={8} />;
      const repeated = <Native border_left={[token, token, token]} color={\`var(--x-\${token}-\${token})\`} />;
    ` }], {}, candidate => { if (candidate.surface) surfaces.push(candidate); });
    const plain = surfaces.filter(value => value.props.gap === 8);
    assert.equal(plain.length, 1);
    assert.deepEqual(plain[0].surface.preset, { gap: 4 });
    assert.deepEqual(plain[0].surface.nativeOnly, ['rows']);
    const repeated = surfaces.filter(value => Array.isArray(value.props.border_left));
    assert.ok(repeated.length > 0);
    for (const value of repeated) assert.equal(new Set(value.props.border_left).size, 1);
    assert.ok(!JSON.stringify(surfaces).includes('--x-red-blue'));
    assert.ok(!JSON.stringify(surfaces).includes('--x-blue-red'));
});

test('surface boolean provenance keeps related attributes correlated and rejects excessive products', () => {
    const surfaces: { props: Record<string, unknown> }[] = [];
    extractUtilityRules([{ file: '/fixture/Boolean.tsx', text: `
      import { frontend } from '@delba/frontend';
      function Native(props) { return frontend.preset.resolve(props); }
      function Card({ selected, active, opened, updated, ghosted }) {
        const fill = selected ? 'red' : active ? 'blue' : opened ? 'white' : 'black';
        const border = selected ? 'red' : active ? 'blue' : 'black';
        const shadow = opened ? 'none' : updated ? '0 0 1px red' : '0 0 1px blue';
        return <Native bg={fill} border_left={border} box_shadow={shadow} opacity={ghosted ? .5 : 1} />;
      }
      function Excess({ a,b,c,d,e,f }) { return <Native color={a?'red':'blue'} bg={b?'red':'blue'}
        border_left={c?'red':'blue'} opacity={d?.5:1} gap={e?4:8} p={f?4:8} />; }
    ` }], {}, candidate => { if (candidate.surface) surfaces.push(candidate); });
    const cards = surfaces.filter(value => 'box_shadow' in value.props);
    assert.ok(cards.length > 1 && cards.length <= 32);
    for (const { props } of cards) {
        if (props.bg === 'red') assert.equal(props.border_left, 'red');
        if (props.bg === 'blue') assert.equal(props.border_left, 'blue');
    }
    assert.equal(surfaces.filter(value => 'p' in value.props).length, 0);
});

test('unproved raw surfaces cannot leave orphan declaration programs', () => {
    const compiler = createPresetCompiler();
    const before = compiler.render(starterFrontend.responsive);
    compiler.collect({ tiers: ['explicit'], props: { gap: 8, color: Symbol('unknown') }, surface: {
        preset: {}, owner: '/fixture/Unknown.tsx:1:Native', target: 'root', nativeOnly: [],
    } });
    const after = compiler.render(starterFrontend.responsive);
    assert.equal(after.count, before.count);
    assert.equal(after.surfaceInventory.length, 0);
});

test('opaque consumer spreads demand broadcasts while wrapper forwarding stays specialized', () => {
    const owners: string[] = [];
    extractUtilityRules([{ file: '/fixture/Spread.tsx', text: `
      import { frontend } from '@delba/frontend';
      function Native(props) { return frontend.preset.resolve(props); }
      function Wrapper({ preset, ...props }) { return <Native preset={preset} {...props} />; }
      function Body(props) { const { ...rest } = props; return <Native {...rest} />; }
      const element = <Wrapper {...runtimeConfiguration} />;
    ` }], {}, candidate => { if (candidate.broadcastAll) owners.push(candidate.broadcastOwner!); });
    assert.equal(owners.length, 1);
    assert.ok(owners[0]!.endsWith(':Wrapper'));
});

test('broadcast demand follows authored tiers and unknown named state properties', () => {
    const compiler = createPresetCompiler();
    compiler.collect({ tiers: ['base', 'explicit'], props: {}, broadcastAll: true });
    compiler.collect({ tiers: ['explicit'], props: { states: { hover: { opacity: Symbol('runtime') } } } });
    const output = compiler.render(starterFrontend.responsive);
    assert.equal(output.broadcast['base\u001fwidth'], true);
    assert.equal(output.broadcast['explicit\u001fwidth'], true);
    assert.equal(output.broadcast['explicit_hover\u001fopacity'], true);
    assert.equal(output.broadcast['explicit_hover\u001fwidth'], undefined);
});

test('direct programs follow proven role, instance, shared spread and state ownership', () => {
    const candidates: { tiers: readonly string[]; props: Record<string, unknown> }[] = [];
    extractUtilityRules([{ file: '/fixture/Ownership.tsx', text: `
      import { frontend } from '@delba/frontend';
      const shared = { gap: 12 };
      const presets = { quiet: { ...shared, h: 32, states: { hover: { opacity: .4 } } } } satisfies frontend.preset.Map<frontend.button.Props>;
      const role = <Button preset={presets.quiet} />;
      const instance = <Button {...shared} p={8} states={{ hover: { cursor: 'pointer' } }} />;
      const sharedStates = { focus: { overflow: 'hidden' } };
      const referenced = { h: 36, states: sharedStates };
      const sharedRole = <Button preset={referenced} />;
      const sharedInstance = <Button states={sharedStates} />;
      frontend.preset.resolve(input, { defaults: { position: 'relative' } });
    ` }], {}, candidate => candidates.push(candidate));
    const tiers = (name: string) => [...new Set(candidates.filter(candidate => Object.hasOwn(candidate.props, name)).flatMap(candidate => candidate.tiers))].sort();
    assert.deepEqual(tiers('gap'), ['base', 'explicit']);
    assert.deepEqual(tiers('h'), ['base']);
    assert.deepEqual(tiers('p'), ['explicit']);
    assert.deepEqual(tiers('opacity'), ['hover']);
    assert.deepEqual(tiers('cursor'), ['explicit_hover']);
    assert.deepEqual(tiers('position'), ['base']);
    assert.deepEqual(tiers('overflow'), ['explicit_focus', 'focus']);
});
type Output = ReturnType<ReturnType<typeof createPresetCompiler>['render']>;
function classes(output: Output) {
    return { ['Version_' + output.version]: 'Version_' + output.version, ...Object.fromEntries(Object.values(output.manifest).flatMap(bucket => bucket.flatMap(program =>
        (['root', 'field'] as const).map(target => {
            const name = compiledPresetClass(program.id, target);
            return [name, name];
        })))) };
}
/** Source-only oracle for the emitter's restricted line grammar, NOT a CSS
 * Module parser or a browser check. Expand & against the single tier parent
 * and keep the enclosing query for exact per-viewport order assertions. */
function flatRules(css: string) {
    const frames: { parent?: string; media?: string }[] = [];
    const result: { selector: string; body: string; media?: string }[] = [];
    for (const raw of css.split('\n')) {
        const line = raw.trim();
        if (!line || line.startsWith('/*') || line === PRESET_LAYER_ORDER.trim()) continue;
        if (line === '}') {
            assert.ok(frames.pop(), 'unbalanced close');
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
        const parent = frames.findLast(frame => frame.parent)?.parent;
        const media = frames.findLast(frame => frame.media)?.media;
        const selector = match[1]!;
        assert.ok(!selector.includes('&') || parent, selector);
        result.push({ selector: parent ? selector.replaceAll('&', parent) : selector, body: match[2]!, media });
    }
    assert.equal(frames.length, 0, 'unbalanced open');
    return result;
}
const canonicalCss = (output: Output) => output.css + output.canonicalCss;
function compiledCss(output: Output) {
    return flatRules(canonicalCss(output)).map(({ selector, body }) => selector + '{' + body + '}').join('\n');
}

test('a named preset and its native states share one ready direct CSS program', () => {
    const output = compileFixture();
    const slots = [...presetTierSlots('base', quiet), ...presetTierSlots('hover', hover),
        ...presetTierSlots('disabled', disabled)];
    const result = selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version);
    assert.equal(result.remaining.length, 0);
    assert.equal(result.classes.length, 1);
    assert.equal(output.ts, compileFixture().ts);
    assert.equal(output.css, compileFixture().css);
    const css = compiledCss(output);
    assert.match(output.cssModule, new RegExp('\\.Version_' + output.version + '\\{--ui-preset-version:\\s*1;?\\}'));
    assert.doesNotMatch(css, /:export/);
    assert.match(css, /height:\s*calc\(var\(--rpx\)\s*\*\s*28\)/);
    assert.match(css, /background:\s*var\(--secondary-hover\)/);
    assert.doesNotMatch(css, /--preset-[\w-]+:/, 'ready programs never define the dynamic transport matrix');
});

test('raw authored admission skips the registry formatter, including finite conditional literals', () => {
    const output = compileFixture();
    const expected = presetSlots(quiet, quiet, { hover, disabled }, {});
    const utility = resolveUtility('gap')!;
    const descriptor = Object.getOwnPropertyDescriptor(utility, 'declare')!;
    Object.defineProperty(utility, 'declare', { ...descriptor, value() { throw new Error('runtime formatting'); } });
    try {
        assert.deepEqual(presetSlots(quiet, quiet, { hover, disabled }, {}, [], output.atoms), expected);
        for (const gap of [8, 12]) {
            const slots = presetSlots({ gap }, { gap }, {}, {}, [], output.atoms);
            assert.equal(selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version).remaining.length, 0);
        }
    } finally { Object.defineProperty(utility, 'declare', descriptor); }
    assert.ok(output.atoms[presetValueKey('gap', 12)!]);
});

test('partial overrides exclude stale base values and null bands; missing CSS retains fallback', () => {
    const output = compileFixture();
    const props = { gap: 12, h: [28, null, 28], color: 'var(--runtime-color)' };
    const slots = presetSlots({ ...quiet, ...props }, props, { hover, disabled }, {}, [], output.atoms);
    const result = selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version);
    assert.ok(result.remaining.some(slot => slot.property === 'color' && slot.value === 'var(--runtime-color)'));
    assert.ok(result.remaining.some(slot => slot.property === 'height' && slot.band === 'd'));
    assert.equal(slots.some(slot => slot.property === 'height' && (slot.band === 'm' || slot.band === 'a')), false);
    assert.equal(slots.some(slot => slot.property === 'gap' && slot.tier === 'base'), false);
    assert.deepEqual(selectPresetPrograms(slots, output.manifest, {}, 'root', output.version), { classes: [], remaining: slots });
});

test('whole role programs reject additional same-tier declarations', () => {
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    compiler.collect({ tiers: ['base'], props: { pt: 4 } });
    const output = compiler.render(starterFrontend.responsive);
    const original = [...presetTierSlots('base', quiet), ...presetTierSlots('hover', hover),
        ...presetTierSlots('disabled', disabled)];
    const whole = selectPresetPrograms(original, output.manifest, classes(output), 'root', output.version);
    assert.equal(whole.classes.length, 1);
    const composed = [...original, ...presetTierSlots('base', { pt: 4 })];
    const result = selectPresetPrograms(composed, output.manifest, classes(output), 'root', output.version);
    assert.equal(result.classes.includes(whole.classes[0]!), false);
    assert.ok(result.remaining.length > 0, 'partial whole roles use canonical property-ordered fallback');
});

test('a changed generated stylesheet never admits stale CSS, while unchanged programs retain IDs', () => {
    const old = compileFixture();
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    compiler.collect({ tiers: ['explicit'], props: { w: 123456 } });
    const current = compiler.render(starterFrontend.responsive);
    const slots = presetTierSlots('explicit', { gap: 12 });
    assert.equal(selectPresetPrograms(slots, current.manifest, classes(old), 'root', current.version).remaining.length, slots.length);
    assert.notEqual(current.version, old.version);
    const oldIds = selectPresetPrograms(slots, old.manifest, classes(old), 'root', old.version).classes;
    const newIds = selectPresetPrograms(slots, current.manifest, classes(current), 'root', current.version).classes;
    assert.ok(oldIds.length);
    assert.deepEqual(newIds, oldIds);
});

test('only field token values preserve root computation with stylesheet-local transport', () => {
    const output = compileFixture();
    const css = compiledCss(output);
    assert.match(css, new RegExp('\\.' + presetRootClass(output.version, 'canonical') + '\\.ui_Field[^{}]*\\{--ui-field-token-[\\w]+:\\s*var\\(--text\\)'));
    assert.match(css, /:where\(\[data-ui-preset-field\]\)\{[^{}]*color:\s*var\(--ui-field-token-/);
    assert.ok(flatRules(output.canonicalCss).some(rule => rule.selector.includes('.' +
        presetMarkerName('d', 'explicit', 'width', 'root')) && rule.body.includes('width:var(')));
    assert.ok(css.includes('width:var(--' + presetMarkerName('d', 'explicit', 'width', 'root') + ')'));
    assert.doesNotMatch(css, /--preset-field-d-hover-background:/);
});

test('source coverage is not truncated by popularity, slot budgets, or buckets', () => {
    const compiler = createPresetCompiler();
    const baselineCount = compiler.render(starterFrontend.responsive).count;
    for (let h = 0; h < 160; h++) compiler.collect({ tiers: ['explicit'], props: { h } });
    compiler.collect({ tiers: ['explicit'], props: { cursor: 'red; } body { color: red', box_shadow: 'calc(1px' } });
    const output = compiler.render(starterFrontend.responsive);
    assert.equal(output.count - baselineCount, 160);
    for (let h = 0; h < 160; h++) {
        const slots = presetSlots({ h }, { h }, {}, {}, [], output.atoms);
        assert.equal(selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version).remaining.length, 0);
    }
    assert.doesNotMatch(canonicalCss(output), /body \{|calc\(1px["']/);
});

test('global programs and fallback rules are imported by their JS owner while proof modules stay local', () => {
    const output = compileFixture();
    const css = compiledCss(output);
    assert.doesNotMatch(css, /:global\(|\.ui_Preset/);
    const root = '.' + presetRootClass(output.version, 'canonical');
    assert.ok(css.includes(root + '.ui_Field'));
    assert.doesNotMatch(output.cssModule, /@import|@layer|duP[CS]_/);
    assert.doesNotMatch(output.componentCssModule, /@import|@layer|duP[CS]_/);
    for (const mode of ['canonical', 'surface'] as const) {
        const bridge = renderComponentStylesBridge(mode);
        assert.ok(bridge.includes("import './du.g.css';\n"));
        assert.ok(bridge.includes(`import './${mode === 'surface' ? 'dpc' : 'dpu'}.g.css';\n`));
        assert.ok(bridge.indexOf("import './du.g.css';") < bridge.indexOf(mode === 'surface' ? "import './dpc.g.css';" : "import './dpu.g.css';"));
    }
    const facade = readFileSync(new URL('../../../../src/core/Preset/Preset.ts', import.meta.url), 'utf8');
    assert.ok(facade.includes("import '#frontend-generated/Preset/du.g.css';"));
    assert.ok(facade.indexOf("import '#frontend-generated/Preset/du.g.css';") < facade.indexOf("import '#frontend-generated/Preset/dpu.g.css';"));
    assert.ok(output.cssModule.includes('.ui_Preset{--ui-preset-anchor-proof:1;}'));
    assert.ok(output.cssModule.includes('.' + PRESET_FALLBACK_SCHEMA + '{'));
    const shared = ':is(' + root + ',.' + presetRootClass(output.version, 'surface') + ')';
    // Both delivery roots share the typography owner; the other declarations
    // retain their canonical root, including alias alternatives.
    for (const match of css.matchAll(/([^{}]+)\{/g)) {
        const selector = match[1]!.trim();
        if (selector.startsWith('@')) continue;
        assert.ok(selector.startsWith(root) || selector.startsWith(shared), selector);
    }
    assert.doesNotMatch(canonicalCss(output), /@each|@for|\$whole-programs:|\$declarations:/);
});

test('generated type tables use bounded contextual literals', () => {
    const compiler = createPresetCompiler();
    for (let h = 0; h < 256; h++) compiler.collect({ tiers: ['explicit'], props: { h } });
    const output = compiler.render(starterFrontend.responsive);
    assert.match(output.ts, /const e: CompiledProgramEntry\[\] = \[\];/);
    assert.ok((output.ts.match(/^e\.push\(/gm) ?? []).length > 1);
    assert.match(output.ts, /const f: Record<string, CompiledSurface\[\]> = Object.create\(null\)/);
});


test('all canonical lanes survive factoring and preserve every conflicting property order', () => {
    const output = compileFixture();
    const media = responsiveMedia(starterFrontend.responsive);
    const query = { d: media.desktop, m: media.mobile, t: media.tablet };
    const rules = flatRules(canonicalCss(output));
    const dynamic = rules.flatMap(rule => {
        const marker = /:var\(--(duv[RF][0-9a-z]+)\);$/.exec(rule.body)?.[1];
        return marker ? [{ marker, ...rule }] : [];
    });
    assert.equal(dynamic.length, PRESET_TIERS.length * PRESET_PROPERTIES.length * PRESET_BANDS.length * 2 + output.broadcastCount * 2);
    assert.equal(new Set(dynamic.map(rule => rule.marker)).size, dynamic.length);
    const phases = presetPropertyPhases();
    assert.equal(phases.length, 3);
    assert.deepEqual([...phases.flat()].sort(), [...PRESET_PROPERTIES].sort());
    for (const css of [output.css, output.canonicalCss])
        assert.ok((css.match(/@media /g) ?? []).length <= PRESET_TIERS.length * PRESET_BANDS.length * (phases.length + 1));
    for (const band of PRESET_BANDS) {
        const expected = PRESET_TIERS.flatMap(tier => PRESET_PROPERTIES.flatMap(property =>
            (['a', band] as const).flatMap(lane =>
                lane === 'a' && !output.broadcast[tier + '\u001f' + property] ? [] :
                    (['root', 'field'] as const).map(target => presetMarkerName(lane, tier, property, target)))));
        const actual = dynamic.filter(rule => !rule.media || rule.media === query[band]).map(rule => rule.marker);
        assert.deepEqual([...actual].sort(), [...expected].sort(), 'exact lane set in each viewport');
        const index = new Map(actual.map((marker, position) => [marker, position]));
        const positions = (tier: string, property: string, target: 'root' | 'field') => (['a', band] as const).flatMap(lane => {
                const position = index.get(presetMarkerName(lane, tier, property, target));
                return position === undefined ? [] : [position];
            });
        for (const target of ['root', 'field'] as const) for (const retained of target === 'field' ? [true, false] : [false]) {
            const properties = PRESET_PROPERTIES.filter(property => retainsPresetFieldTypography(target, property) === retained);
            let previousTierEnd = -1;
            for (const tier of PRESET_TIERS) {
                const tierPositions = properties.flatMap(property => positions(tier, property, target));
                assert.ok(Math.min(...tierPositions) > previousTierEnd, 'tiers are not interleaved within each independent owner');
                previousTierEnd = Math.max(...tierPositions);
                for (const property of properties) {
                    const order = positions(tier, property, target);
                    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'broadcast precedes the viewport band');
                }
                for (const [before, after] of PRESET_CASCADE_EDGES) if (properties.includes(before) && properties.includes(after))
                    assert.ok(Math.max(...positions(tier, before, target)) < Math.min(...positions(tier, after, target)), before + ' before ' + after);
            }
        }
    }
    const unconditional = dynamic.filter(rule => !rule.media).map(rule => rule.marker);
    assert.equal(unconditional.length, output.broadcastCount * 2);
    assert.equal((output.canonicalCss.match(new RegExp('^\\.' + presetRootClass(output.version, 'canonical') + '(?:\\:where\\(.*\\))?\\{$', 'gm')) ?? []).length, PRESET_TIERS.length);
    for (const css of [output.css, output.canonicalCss]) assert.equal((css.match(/:where\(:is\(:hover, /g) ?? []).length, 2);
    assert.doesNotMatch(canonicalCss(output), /@use|\$breakpoints|#\{/);
});

test('responsive queries are supplied by the host and fence the same programs across config changes', () => {
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    const first = compiler.render(starterFrontend.responsive);
    const responsive = {
        ...starterFrontend.responsive,
        tablet: { ...starterFrontend.responsive.tablet, minWidth: 700 },
        desktop: { ...starterFrontend.responsive.desktop, minWidth: 1200 },
    };
    const next = compiler.render(responsive);
    const queries = responsiveMedia(responsive);
    for (const css of [next.css, next.canonicalCss])
        for (const query of [queries.desktop, queries.mobile, queries.tablet]) assert.ok(css.includes('@media ' + query + '{'));
    assert.notEqual(first.version, next.version);
    assert.deepEqual(first.entries, next.entries, 'program identity depends on slots, not media');
    assert.ok(next.cssModule.includes('.Version_' + next.version + '{'));
    assert.ok(!next.cssModule.includes('.Version_' + first.version + '{'));
    const slots = presetTierSlots('explicit', { gap: 12 });
    assert.deepEqual(selectPresetPrograms(slots, next.manifest, classes(first), 'root', next.version).remaining, slots);
});


test('selector factoring preserves per-property order and refuses conflicting merge order', () => {
    const rows = [
        { selector: '&.a', property: 'width', value: '1px' },
        { selector: '&.b', property: 'width', value: '2px' },
        { selector: '&.a', property: 'color', value: 'red' },
        { selector: '&.b', property: 'color', value: 'blue' },
    ] as const;
    assert.equal(emitOrderedDeclarations(rows), '&.a{width:1px;color:red;}\n&.b{width:2px;color:blue;}\n');
    const cycle = [rows[0], rows[1], rows[3], rows[2]];
    assert.equal(emitOrderedDeclarations(cycle), '&.a{width:1px;}\n&.b{width:2px;}\n&.b{color:blue;}\n&.a{color:red;}\n');
});

test('packed manifest keys round-trip every lane and retain CSS value bytes', () => {
    const value = 'var(--test, url("https://example.invalid/a:b"))';
    const keys = new Set<string>();
    for (const tier of PRESET_TIERS) for (const property of PRESET_PROPERTIES) for (const band of ['a', ...PRESET_BANDS] as const) {
        const slot = { band, tier, property, value };
        const key = presetSlotKey(slot);
        keys.add(key);
        assert.deepEqual(programSlots(key, { id: 'AAAAAAAA', rest: [] }), [slot]);
        for (const target of ['root', 'field'] as const)
            for (const compact of [false, true])
                assert.deepEqual(presetVariableSlot('--' + presetMarkerName(band, tier, property, target, compact), value, target), slot);
    }
    assert.equal(keys.size, 4 * PRESET_PROPERTIES.length * PRESET_TIERS.length);
    assert.throws(() => programSlots('not-a-lane', { id: 'AAAAAAAA', rest: [] }), /Invalid compiled/);
    const output = compileFixture();
    for (const entry of output.entries) for (const target of ['root', 'field'] as const) {
        const name = compiledPresetClass(entry.id, target);
        assert.equal(name.length, 12);
        assert.equal(compiledPresetId(name, target), entry.id);
        assert.equal(compiledPresetId(name, target === 'field' ? 'root' : 'field'), undefined);
    }
});

test('the configured role remains static when a known metric is explicitly overridden', () => {
    const compiler = createPresetCompiler();
    const role = Object.keys(TYPOGRAPHY_FIELDS).find(name =>
        presetTierSlots('base', { font: name }).some(slot => slot.property === 'font-weight' && slot.band === 'a'))!;
    assert.ok(role);
    compiler.collect({ tiers: ['explicit'], props: { font_weight: 600 } });
    const output = compiler.render(starterFrontend.responsive);
    const instance = { font_weight: 600, cursor: 'var(--unknown-heading-cursor)' };
    const slots = presetSlots({ font: role, ...instance }, instance, {}, {}, [], output.atoms);
    for (const target of ['root', 'field'] as const) {
        const result = selectPresetPrograms(slots, output.manifest, classes(output), target, output.version);
        assert.deepEqual(result.remaining, slots.filter(slot => slot.property === 'cursor'));
        assert.equal(result.classes.length, 2, 'one residual role and one explicit weight');
    }
    const partial = { font_weight: [600, null, 600] };
    const partialSlots = presetSlots({ font: role, ...partial }, partial, {}, {}, [], output.atoms);
    const partialResult = selectPresetPrograms(partialSlots, output.manifest, classes(output), 'root', output.version);
    assert.ok(!partialResult.remaining.some(slot => slot.tier === 'base' && slot.property === 'font-weight'),
        'surviving mobile role field has a static band program');
});

test('the packed generated module reconstructs the exact admission tables', async () => {
    const compiler = createPresetCompiler();
    for (const gap of [8, 12, 16]) compiler.collect({
        tiers: ['explicit'], props: { gap }, surface: {
            preset: { h: 32, states: { hover: { bg: 'var(--secondary-hover)' } } },
            target: 'root', nativeOnly: [], owner: '/fixture/Shared.tsx',
        },
    });
    const output = compiler.render(starterFrontend.responsive);
    const js = ts.transpileModule(output.ts, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    const generated = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
    const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
    assert.deepEqual(plain(generated.compiledPresetPrograms), plain(output.manifest));
    assert.deepEqual(plain(generated.compiledPresetAtoms), plain(output.atoms));
    assert.deepEqual(plain(generated.compiledPresetSurfaces), plain(output.surfaces));
    assert.deepEqual(plain(generated.compiledPresetBroadcast), plain(output.broadcast));
    assert.deepEqual(plain(generated.compiledPresetBundles), plain(output.bundles));
    assert.equal(generated.compiledPresetVersion, output.version);
    const surfaces = (Object.values(generated.compiledPresetSurfaces) as NonNullable<typeof output.surfaces[string]>[]).flat();
    assert.ok(surfaces.length >= 3);
    assert.equal(surfaces[0]!.preset, surfaces[1]!.preset);
    assert.equal(surfaces[0]!.presetStates, surfaces[1]!.presetStates);
});

test('fallback namespace is selected by the loaded CSS schema and version mismatch still expands all bands', () => {
    const slot = { band: 'a', tier: 'explicit', property: 'width', value: '173px' } as const;
    const broadcast = { ['explicit\u001fwidth']: true as const };
    assert.deepEqual(presetFallbackMarkers(slot, 'root', broadcast, true), [presetMarkerName('a', 'explicit', 'width', 'root')]);
    assert.deepEqual(presetFallbackMarkers(slot, 'root', broadcast, false, false),
        PRESET_BANDS.map(band => presetMarkerName(band, 'explicit', 'width', 'root', false)));
    for (const keyword of ['inherit', 'initial', 'unset', 'revert', 'revert-layer'])
        assert.deepEqual(presetFallbackMarkers({ ...slot, value: keyword }, 'field', broadcast, true),
            PRESET_BANDS.map(band => presetMarkerName(band, 'explicit', 'width', 'field')));
    assert.ok(compileFixture().cssModule.includes('.' + PRESET_FALLBACK_SCHEMA + '{'));
});

test('mixed source surfaces can deliver one alias without adding declarations or guessing runtime values', async () => {
    const compiler = createPresetCompiler();
    compiler.collect({ tiers: ['explicit'], props: { gap: 8 } });
    for (const target of ['root', 'field'] as const) {
        for (const owner of ['A', 'B']) compiler.collect({
            tiers: ['explicit'], props: { gap: 8, w: Symbol('unknown'), bg: Symbol('unknown') },
            surface: { preset: {}, target, nativeOnly: [], owner: '/fixture/' + owner + '.tsx' },
        });
    }
    const output = compiler.render(starterFrontend.responsive);
    const rules = flatRules(canonicalCss(output));
    const props = { gap: 8, w: 'var(--runtime-w)', bg: 'var(--runtime-bg)' };
    const slots = presetSlots({}, props, {}, {}, [], output.atoms);
    for (const target of ['root', 'field'] as const) {
        const chosen = selectPresetPrograms(slots, output.manifest, classes(output), target, output.version);
        const members = [...chosen.classes, ...chosen.remaining.flatMap(slot => presetFallbackMarkers(slot, target, output.broadcast, true))];
        assert.ok(members.length >= 2);
        const bundle = output.bundles[presetBundleKey(members, target)];
        assert.ok(bundle, 'source candidate must generate the exact mixed delivery alias');
        const alias = compiledPresetClass(bundle.id, target);
        assert.deepEqual(compactPresetClasses([...members].reverse(), output.bundles, target, true), [alias]);
        assert.deepEqual(compactPresetClasses(members, output.bundles, target, false), members);
        assert.deepEqual(compactPresetClasses(members.slice(1), output.bundles, target, true), members.slice(1));
        assert.deepEqual(compactPresetClasses(members, output.bundles, target === 'root' ? 'field' : 'root', true), members);
        assert.deepEqual(expandPresetClass(alias, target, { [bundle.id]: bundle }), bundle.members);
        const matches = (name: string, selector: string) => new RegExp('\\.' + name + '(?=[^\\w-]|$)').test(selector);
        assert.deepEqual(rules.filter(rule => matches(alias, rule.selector)),
            rules.filter(rule => members.some(member => matches(member, rule.selector))),
            'alias matches precisely the same declarations, in the same tier and order');
    }
    assert.ok(output.bundleCost <= output.bundleBudget);
    assert.doesNotMatch(canonicalCss(output), /--du-shape-probe/);
    const js = ts.transpileModule(output.ts, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    const generated = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
    assert.deepEqual(JSON.parse(JSON.stringify(generated.compiledPresetBundles)), JSON.parse(JSON.stringify(output.bundles)));
    for (const bundle of Object.values(generated.compiledPresetBundles) as NonNullable<typeof output.bundles[string]>[])
        assert.equal(generated.compiledPresetBundleEntries[bundle.id], bundle);
});
