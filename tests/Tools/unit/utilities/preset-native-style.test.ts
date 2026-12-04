import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

import { presetValueKey, programSlots } from '../../../../src/core/Preset/PresetPrograms';
import { presetSlots } from '../../../../src/core/Preset/PresetPlan';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';

const preset = {
    gap: [8, 8, 8],
    p: [[4, 8], [4, 8], [4, 8]],
    bg: 'white',
    states: { hover: { bg: 'blue' }, disabled: { opacity: 0.4 } },
};
const gridStyle = { display: 'grid', gridTemplateColumns: '120px minmax(0, 1fr)', gridColumn: '1 / -1' };
const compile = (style: unknown, nativeOnly: readonly string[] = []) => {
    const compiler = createPresetCompiler();
    compiler.collect({
        tiers: ['explicit'],
        props: { style, gap: [12, 12, 12], rows: 2 },
        surface: { preset, target: 'root', nativeOnly, owner: '/fixture/Row.tsx:1:Native' },
    });
    return compiler.render(starterFrontend.responsive);
};

async function resolverFor(output: ReturnType<typeof compile>, slowPlanner = false) {
    const javascript = (source: string) => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText).toString('base64');
    const manifest = slowPlanner ? output.ts.replace(
        'export const compiledPresetSurfaces: Readonly<Record<string, readonly CompiledSurface[] | undefined>> = f;',
        'export const compiledPresetSurfaces: Readonly<Record<string, readonly CompiledSurface[] | undefined>> = {};',
    ) : output.ts;
    if (slowPlanner) assert.notEqual(manifest, output.ts);
    const generated = javascript(manifest);
    const resolverFile = new URL('../../../../src/core/Preset/PresetResolver.ts', import.meta.url);
    const source = readFileSync(resolverFile, 'utf8').replace(/from '((?:\.|#frontend-generated\/)[^']+)'/g,
        (_, specifier: string) => 'from ' + JSON.stringify(specifier === '#frontend-generated/Preset/Preset.generated' ? generated : new URL(specifier, resolverFile).href));
    return await import(javascript(source)) as typeof import('../../../../src/core/Preset/PresetResolver');
}
const stylesFor = (output: ReturnType<typeof compile>) => ({
    ui_Preset: 'fixture', Fallback_3: 'schema', ['Version_' + output.version]: 'version',
});

test('literal native grid style admits a complete surface and preserves inline data without Preset variables', async () => {
    const output = compile(gridStyle);
    const styleKey = presetValueKey('style', gridStyle)!;
    assert.deepEqual(output.atoms[styleKey], []);
    assert.equal(output.surfaceInventory.length, 1);
    const resolver = await resolverFor(output);
    const result = resolver.resolveComponentPresetProps({ preset, style: gridStyle, gap: [12, 12, 12], rows: 2 }, {}, stylesFor(output));
    assert.equal(result.resource, undefined);
    assert.deepEqual(result.props.style, gridStyle);
    assert.equal(result.props.className.split(/\s+/).filter(name => /^duR_/.test(name)).length, 1);
    assert.doesNotMatch(result.props.className, /duvR|duSR_/);
    assert.ok(Object.keys(result.props.style).every(name => !name.startsWith('--duv')));
});

test('native transport values share one admission key without changing the authored Preset plan', async () => {
    const changed = { display: 'grid', gridTemplateColumns: '32px 1fr', padding: 37, '--row-columns': '20px 1fr' };
    const output = compile(gridStyle), other = compile(changed);
    assert.equal(presetValueKey('style', gridStyle), presetValueKey('style', changed));
    assert.deepEqual(output.entries, other.entries);
    assert.deepEqual(output.surfaces, other.surfaces);
    assert.equal(output.version, other.version);
    assert.doesNotMatch(output.ts, /120px minmax|32px 1fr|row-columns/);
    const resolver = await resolverFor(output);
    const result = resolver.resolveComponentPresetProps({ preset, style: changed, gap: [12, 12, 12], rows: 2 }, {}, stylesFor(output));
    assert.equal(result.resource, undefined);
    assert.deepEqual(result.props.style, changed);
    const expected = presetSlots({ ...preset, gap: [12, 12, 12], rows: 2 },
        { gap: [12, 12, 12], rows: 2 }, preset.states, {}, [], output.atoms);
    const surface = Object.values(output.surfaces).flat().find(value => value)!;
    const entry = output.entries.find(value => value.id === surface.id)!;
    assert.deepEqual(programSlots(entry.anchor, entry).map(slot => JSON.stringify(slot)).sort(),
        expected.map(slot => JSON.stringify(slot)).sort());
});

test('plain and null-prototype finite style data are admitted without reading accessors', () => {
    const data = Object.assign(Object.create(null), { opacity: 0.5, color: 'red', margin: null, display: undefined });
    assert.equal(presetValueKey('style', data), presetValueKey('style', gridStyle));
    let reads = 0;
    const accessor = { get display() { reads++; return 'grid'; } };
    assert.equal(presetValueKey('style', accessor), undefined);
    assert.equal(compile(accessor).surfaceInventory.length, 0);
    assert.equal(reads, 0);
});

const unsafeStyles = [
    { gridTemplateColumns: 'var(--registry-columns)' },
    { color: 'VAR(--external, red)' },
    { color: 'var (--external)' },
    { '--duvR0': 'red' },
    { '--ui_pm2_r0': 'red' },
    { '--ui-preset-color': 'red' },
    { '--ui-field-token-0': 'red' },
    { '--preset-color': 'red' },
    { color: 'var(--duvR0)' },
    { color: '--ui-preset-color' },
    { color: 'v\\61r(--external)' },
    { color: 'v/**/ar(--external)' },
    { 'co\\6cor': 'red' },
    { color: { value: 'red' } },
    { color: ['red'] },
    { opacity: Infinity },
    { opacity: NaN },
    { color: Symbol('unknown') },
    { color: () => 'red' },
    Object.create({ color: 'red' }),
    Object.defineProperty({}, 'color', { value: 'red', enumerable: false }),
    { [Symbol('color')]: 'red' },
];

test('private transport, indirect variables and opaque style data keep compiler admission closed', () => {
    for (const style of unsafeStyles) {
        assert.equal(presetValueKey('style', style), undefined);
        assert.equal(compile(style).surfaceInventory.length, 0);
    }
    assert.equal(presetValueKey('root_style', gridStyle), undefined);
    assert.equal(presetValueKey('style', Symbol('unknown')), undefined);
});

test('unsafe runtime replacement keeps the existing exact-slot planner semantics', async () => {
    const output = compile(gridStyle);
    const resolver = await resolverFor(output);
    const ordinary = await resolverFor(output, true);
    for (const style of unsafeStyles.slice(0, 12)) {
        const input = { preset, style, gap: [12, 12, 12], rows: 2 };
        assert.deepEqual(resolver.resolveComponentPresetProps(input, {}, stylesFor(output)),
            ordinary.resolveComponentPresetProps(input, {}, stylesFor(output)));
    }
});

test('style transport preserves nativeOnly and stale CSS admission fences', async () => {
    const output = compile(gridStyle, ['rows']);
    const resolver = await resolverFor(output);
    const input = { preset, style: gridStyle, gap: [12, 12, 12], rows: 2 };
    const admitted = resolver.resolveComponentPresetProps(input, { nativeOnly: ['rows'] }, stylesFor(output));
    assert.equal(admitted.resource, undefined);
    assert.deepEqual(admitted.props.style, gridStyle);
    const ordinary = await resolverFor(output, true);
    const changedNative = resolver.resolveComponentPresetProps(input, {}, stylesFor(output));
    assert.deepEqual(changedNative, ordinary.resolveComponentPresetProps(input, {}, stylesFor(output)));
    const stale = resolver.resolveComponentPresetProps(input, { nativeOnly: ['rows'] }, { ui_Preset: 'fixture', Fallback_3: 'schema' });
    assert.ok(stale.resource);
    assert.deepEqual(Object.fromEntries(Object.entries(stale.props.style).filter(([name]) => !name.startsWith('--duv'))), gridStyle);
});


test('derived pending state retains whole-surface admission without a visual loading state', async () => {
    const output = compile(gridStyle);
    const resolver = await resolverFor(output);
    const input = { preset, style: gridStyle, gap: [12, 12, 12], rows: 2 };
    const idle = resolver.resolveComponentPresetProps(input, {}, stylesFor(output));
    const pending = resolver.resolveComponentPresetProps(input, {}, stylesFor(output), 'disabled loading');
    assert.equal(pending.resource, undefined);
    assert.equal(pending.props.className, idle.props.className);
    assert.deepEqual(pending.props.style, idle.props.style);
    assert.equal((pending.props as { state?: string }).state, 'disabled loading');
});

test('derived custom state with visual data keeps the canonical planner fallback', async () => {
    const output = compile(gridStyle);
    const resolver = await resolverFor(output);
    const input = { preset: { ...preset, states: { ...preset.states, loading: { bg: 'var(--derived-pending)' } } },
        style: gridStyle, gap: [12, 12, 12], rows: 2 };
    const pending = resolver.resolveComponentPresetProps(input, {}, stylesFor(output), 'disabled loading');
    assert.ok(Object.values(pending.props.style).includes('var(--derived-pending)'));
    assert.equal((pending.props as { state?: string }).state, 'disabled loading');
    assert.ok(pending.resource, 'a real visual custom state must not admit the unchanged static surface');
});
