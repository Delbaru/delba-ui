import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileString } from 'sass';
import { gzipSync } from 'node:zlib';
import { extractUtilityRules, type PresetCandidate } from '../../../../tools/utilities/extract';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { presetTierSlots, presetSlots } from '../../../../src/core/Preset/PresetPlan';
import { compiledPresetClass, selectPresetFragments } from '../../../../src/core/Preset/PresetFragments';

const fixture = [{
    file: '/fixture/Button.tsx',
    text: `
const presets = {
    quiet: { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)',
        states: { hover: { bg: 'var(--secondary-hover)' }, disabled: { opacity: 0.4 } } }
} satisfies ButtonPresets;
const element = <Button preset={presets.quiet} minW={0} gap={12} />;
`,
}];
const quiet = { h: [28,28,28], p: [[4,8],[4,8],[4,8]], gap: 8, color: 'var(--text)' };
const hover = { bg: 'var(--secondary-hover)' };
const disabled = { opacity: 0.4 };
const compileFixture = () => {
    const compiler = createPresetCompiler();
    extractUtilityRules(fixture, {}, compiler.collect);
    return compiler.render();
};

function classes(output: ReturnType<ReturnType<typeof createPresetCompiler>['render']>) {
    return Object.fromEntries(Object.values(output.manifest).flatMap(bucket => bucket.flatMap(fragment =>
        (['root', 'field'] as const).map(target => {
            const name = compiledPresetClass(fragment.id, target);
            return [name, name];
        }))));
}

function compiledCss(output: ReturnType<ReturnType<typeof createPresetCompiler>['render']>) {
    const stylesheet = new URL('../../../../src/core/Preset/Preset.module.scss', import.meta.url);
    const source = readFileSync(stylesheet, 'utf8').replace("'./preset-generated'", "'fixture:preset'");
    return compileString(source, {
        url: pathToFileURL(fileURLToPath(stylesheet)),
        importers: [{
            canonicalize(url) { return url === 'fixture:preset' ? new URL(url) : null; },
            load(url) { return url.protocol === 'fixture:' ? { contents: output.scss, syntax: 'scss' } : null; },
        }],
        style: 'compressed',
        silenceDeprecations: ['if-function'],
    }).css;
}

test('existing AST extraction compiles actual named preset and native state fragments', () => {
    const output = compileFixture();
    const slots = [...presetTierSlots('base', quiet), ...presetTierSlots('hover', hover),
        ...presetTierSlots('disabled', disabled)];
    const result = selectPresetFragments(slots, output.manifest, classes(output), 'root');
    assert.equal(result.remaining.length, 0);
    assert.equal(result.classes.length, 3, 'one exact reusable group per tier');
    assert.equal(output.ts, compileFixture().ts);
    assert.equal(output.scss, compileFixture().scss);
});

test('exact override, missing stylesheet class and null-band values retain fallback', () => {
    const output = compileFixture();
    const props = { gap: 12, h: [28, null, 28], color: 'var(--runtime-color)' };
    const slots = presetSlots({ ...quiet, ...props }, props, { hover, disabled }, {});
    const result = selectPresetFragments(slots, output.manifest, classes(output), 'root');
    assert.ok(result.remaining.some(slot => slot.property === 'color' && slot.value === 'var(--runtime-color)'));
    assert.ok(result.remaining.some(slot => slot.property === 'height' && slot.band === 'd'));
    assert.equal(slots.some(slot => slot.property === 'height' && (slot.band === 'm' || slot.band === 'a')), false);
    assert.equal(slots.some(slot => slot.property === 'gap' && slot.tier === 'base'), false);
    assert.deepEqual(selectPresetFragments(slots, output.manifest, {}, 'root'), { classes: [], remaining: slots });
});

test('compiled source reaches the existing Sass selector and field destination', () => {
    const output = compileFixture();
    const css = compiledCss(output);
    const slots = presetTierSlots('hover', hover);
    const root = selectPresetFragments(slots, output.manifest, classes(output), 'root').classes[0];
    const field = selectPresetFragments(slots, output.manifest, classes(output), 'field').classes[0];
    assert.ok(root && field && root !== field);
    assert.ok(css.includes('.' + root));
    assert.ok(css.includes('.' + field));
    assert.match(css, /--preset-d-hover-background:\s*var\(--secondary-hover\)/);
    assert.match(css, /--preset-field-d-hover-background:\s*var\(--secondary-hover\)/);
    assert.match(css, /\.Preset\.Field:is\([^{}]+\):where\([^{}]+\)\s*>\s*:where\(\[data-ui-preset-field\]\)/);
    assert.match(css, /background:\s*var\(--preset-field-d-hover-background\)/);
    assert.match(css, /\.Preset\.d_explicit_width\s*\{/,
        'uncompiled fallback keeps its two-class specificity without :is');
    assert.doesNotMatch(css, /\.Preset:is\(\.d_explicit_width\)/);
});

test('compiler is bounded and rejects unsafe static strings; unknown slots are not omitted at runtime', () => {
    const compiler = createPresetCompiler();
    const candidates: PresetCandidate[] = Array.from({ length: 4000 }, (_, i) =>
        ({ tiers: ['explicit'], props: { h: i } }));
    for (const candidate of candidates) compiler.collect(candidate);
    compiler.collect({ tiers: ['explicit'], props: { cursor: 'red; } body { color: red', boxShadow: 'calc(1px' } });
    const output = compiler.render();
    assert.equal(output.slots, 64);
    const baseline = compiledCss(createPresetCompiler().render());
    const css = compiledCss(output);
    assert.ok(Buffer.byteLength(css) - Buffer.byteLength(baseline) < 100_000,
        'bounded compilation must not multiply the fallback stylesheet');
    assert.ok(gzipSync(css).length - gzipSync(baseline).length < 10_000,
        '64 diverse numeric slots must add less than 10KB gzip');
    assert.ok(Object.values(output.manifest).every(bucket => bucket.length <= 12));
    assert.doesNotMatch(output.scss, /body \{|calc\(1px["']/);
});
