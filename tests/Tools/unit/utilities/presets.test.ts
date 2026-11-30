import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileString } from 'sass';
import { extractUtilityRules } from '../../../../tools/utilities/extract';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { presetTierSlots, presetSlots } from '../../../../src/core/Preset/PresetPlan';
import { compiledPresetClass, selectPresetPrograms, presetValueKey, presetMarkerName } from '../../../../src/core/Preset/PresetPrograms';
import { resolveUtility } from '../../../../src/core/utilities/registry';

const fixture = [{ file: '/fixture/Button.tsx', text: `
const presets = {
 quiet: { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)',
   states: { hover: { bg: 'var(--secondary-hover)' }, disabled: { opacity: 0.4 } } }
} satisfies ButtonPresets;
const element = <Button preset={presets.quiet} minW={0} gap={12} />;
const finite = <Button gap={small ? 8 : 12} />;
` }];
const quiet = { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)' };
const hover = { bg: 'var(--secondary-hover)' };
const disabled = { opacity: 0.4 };
const compileFixture = () => {
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    return compiler.render();
};

test('source surfaces resolve known wrapper branches and preserve repeated finite bindings', () => {
    const surfaces: { props: Record<string, unknown>; surface: { preset: Record<string, unknown>; nativeOnly: readonly string[] } }[] = [];
    extractUtilityRules([{ file: '/fixture/Surface.tsx', text: `
      function Native(props) { return resolvePresetProps(props, { defaults: { gap: 4 }, nativeOnly: ['rows'] }); }
      const presets = { first: { p: 4 }, second: { p: 8 } };
      function Wrapper({ preset, ...props }) { return <Native preset={preset ? presets[preset] : undefined} {...props} />; }
      const colors = ['red', 'blue'];
      const token = colors[index];
      const border = '1px solid ' + token;
      const plain = <Wrapper gap={8} />;
      const repeated = <Native borderL={[token, token, token]} color={\`var(--x-\${token}-\${token})\`} />;
    ` }], {}, candidate => { if (candidate.surface) surfaces.push(candidate); });
    const plain = surfaces.filter(value => value.props.gap === 8);
    assert.equal(plain.length, 1);
    assert.deepEqual(plain[0].surface.preset, { gap: 4 });
    assert.deepEqual(plain[0].surface.nativeOnly, ['rows']);
    const repeated = surfaces.filter(value => Array.isArray(value.props.borderL));
    assert.ok(repeated.length > 0);
    for (const value of repeated) assert.equal(new Set(value.props.borderL).size, 1);
    assert.ok(!JSON.stringify(surfaces).includes('--x-red-blue'));
    assert.ok(!JSON.stringify(surfaces).includes('--x-blue-red'));
});

test('surface boolean provenance keeps related attributes correlated and rejects excessive products', () => {
    const surfaces: { props: Record<string, unknown> }[] = [];
    extractUtilityRules([{ file: '/fixture/Boolean.tsx', text: `
      function Native(props) { return resolvePresetProps(props); }
      function Card({ selected, active, opened, updated, ghosted }) {
        const fill = selected ? 'red' : active ? 'blue' : opened ? 'white' : 'black';
        const border = selected ? 'red' : active ? 'blue' : 'black';
        const shadow = opened ? 'none' : updated ? '0 0 1px red' : '0 0 1px blue';
        return <Native bg={fill} borderL={border} boxShadow={shadow} opacity={ghosted ? .5 : 1} />;
      }
      function Excess({ a,b,c,d,e,f }) { return <Native color={a?'red':'blue'} bg={b?'red':'blue'}
        borderL={c?'red':'blue'} opacity={d?.5:1} gap={e?4:8} p={f?4:8} />; }
    ` }], {}, candidate => { if (candidate.surface) surfaces.push(candidate); });
    const cards = surfaces.filter(value => 'boxShadow' in value.props);
    assert.ok(cards.length > 1 && cards.length <= 32);
    for (const { props } of cards) {
        if (props.bg === 'red') assert.equal(props.borderL, 'red');
        if (props.bg === 'blue') assert.equal(props.borderL, 'blue');
    }
    assert.equal(surfaces.filter(value => 'p' in value.props).length, 0);
});

test('unproved raw surfaces cannot leave orphan declaration programs', () => {
    const compiler = createPresetCompiler();
    const before = compiler.render();
    compiler.collect({ tiers: ['explicit'], props: { gap: 8, color: Symbol('unknown') }, surface: {
        preset: {}, owner: '/fixture/Unknown.tsx:1:Native', target: 'root', nativeOnly: [],
    } });
    const after = compiler.render();
    assert.equal(after.count, before.count);
    assert.equal(after.surfaceInventory.length, 0);
});

test('opaque consumer spreads demand broadcasts while wrapper forwarding stays specialized', () => {
    const owners: string[] = [];
    extractUtilityRules([{ file: '/fixture/Spread.tsx', text: `
      function Native(props) { return resolvePresetProps(props); }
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
    const output = compiler.render();
    assert.equal(output.broadcast['base\u001fwidth'], true);
    assert.equal(output.broadcast['explicit\u001fwidth'], true);
    assert.equal(output.broadcast['explicit_hover\u001fopacity'], true);
    assert.equal(output.broadcast['explicit_hover\u001fwidth'], undefined);
});

test('direct programs follow proven role, instance, shared spread and state ownership', () => {
    const candidates: { tiers: readonly string[]; props: Record<string, unknown> }[] = [];
    extractUtilityRules([{ file: '/fixture/Ownership.tsx', text: `
      const shared = { gap: 12 };
      const presets = { quiet: { ...shared, h: 32, states: { hover: { opacity: .4 } } } } satisfies ButtonPresets;
      const role = <Button preset={presets.quiet} />;
      const instance = <Button {...shared} p={8} states={{ hover: { cursor: 'pointer' } }} />;
      const sharedStates = { focus: { overflow: 'hidden' } };
      const referenced = { h: 36, states: sharedStates };
      const sharedRole = <Button preset={referenced} />;
      const sharedInstance = <Button states={sharedStates} />;
      resolvePresetProps(input, { defaults: { position: 'relative' } });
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
function compiledCss(output: Output) {
    const stylesheet = new URL('../../../../src/core/Preset/Preset.module.scss', import.meta.url);
    const source = readFileSync(stylesheet, 'utf8').replace("'./preset-generated'", "'fixture:preset'");
    return compileString(source, {
        url: pathToFileURL(fileURLToPath(stylesheet)),
        importers: [{
            canonicalize(url) { return url === 'fixture:preset' ? new URL(url) : null; },
            load(url) { return url.protocol === 'fixture:' ? { contents: output.scss, syntax: 'scss' } : null; },
        }],
        style: 'compressed', silenceDeprecations: ['if-function'],
    }).css;
}

test('a named preset and its native states share one ready direct CSS program', () => {
    const output = compileFixture();
    const slots = [...presetTierSlots('base', quiet), ...presetTierSlots('hover', hover),
        ...presetTierSlots('disabled', disabled)];
    const result = selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version);
    assert.equal(result.remaining.length, 0);
    assert.equal(result.classes.length, 1);
    assert.equal(output.ts, compileFixture().ts);
    assert.equal(output.scss, compileFixture().scss);
    const css = compiledCss(output);
    assert.match(css, new RegExp('\\.Version_' + output.version + '\\{--ui-preset-version:\\s*1\\}'));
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
    const output = compiler.render();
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
    const current = compiler.render();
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
    assert.match(css, /\.ui_Preset:global\(\.ui_Field\)[^{}]*\{--ui-field-token-[\w]+:\s*var\(--text\)/);
    assert.match(css, /:where\(\[data-ui-preset-field\]\)\{[^{}]*color:\s*var\(--ui-field-token-/);
    assert.ok(css.includes('.ui_Preset:global(.' + presetMarkerName('d', 'explicit', 'width', 'root') + '){'));
    assert.ok(css.includes('width:var(--' + presetMarkerName('d', 'explicit', 'width', 'root') + ')'));
    assert.doesNotMatch(css, /--preset-field-d-hover-background:/);
});

test('source coverage is not truncated by popularity, slot budgets, or buckets', () => {
    const compiler = createPresetCompiler();
    const baselineCount = compiler.render().count;
    for (let h = 0; h < 160; h++) compiler.collect({ tiers: ['explicit'], props: { h } });
    compiler.collect({ tiers: ['explicit'], props: { cursor: 'red; } body { color: red', boxShadow: 'calc(1px' } });
    const output = compiler.render();
    assert.equal(output.count - baselineCount, 160);
    for (let h = 0; h < 160; h++) {
        const slots = presetSlots({ h }, { h }, {}, {}, [], output.atoms);
        assert.equal(selectPresetPrograms(slots, output.manifest, classes(output), 'root', output.version).remaining.length, 0);
    }
    assert.doesNotMatch(output.scss, /body \{|calc\(1px["']/);
});

test('emitted program, field-token and fallback selectors have a real local CSS Module root', () => {
    const output = compileFixture();
    const css = compiledCss(output);
    assert.doesNotMatch(css, /:global\(\.ui_Preset\)/);
    assert.match(css, /\.ui_Preset:global\(\.ui_Field\)/);
    // All generated style rule selectors must retain the local root after
    // removing global markers, including comma-separated and :is alternatives.
    for (const match of css.matchAll(/([^{}]+)\{/g)) {
        const selector = match[1]!.trim();
        if (selector.startsWith('@') || selector.startsWith('.Version_')) continue;
        assert.ok(selector.startsWith('.ui_Preset'), selector);
    }
    assert.doesNotMatch(output.scss, /@each|@for|\$whole-programs:|\$declarations:/);
});

test('generated type tables use bounded contextual literals', () => {
    const compiler = createPresetCompiler();
    for (let h = 0; h < 256; h++) compiler.collect({ tiers: ['explicit'], props: { h } });
    const output = compiler.render();
    assert.match(output.ts, /const e: CompiledProgramEntry\[\] = \[\];/);
    assert.ok((output.ts.match(/^e\.push\(/gm) ?? []).length > 1);
    assert.match(output.ts, /const f: Record<string, CompiledSurface\[\]> = Object.create\(null\)/);
});
