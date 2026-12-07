import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';
import { presetProgramBlockOrder, programSlots } from '../../../../src/core/Preset/PresetPrograms';

const box = { gap: 8, states: { hover: { bg: 'var(--secondary-hover)' }, disabled: { opacity: .4 } } };
const checkbox = { r: 8, align: 'center', justify: 'center', border_width: 1, border_style: 'solid',
    border_color: 'var(--checkbox-box-border, var(--text-muted))',
    states: { hover: { border_color: 'var(--checkbox-hover-border, var(--text))' },
        checked: { bg: 'var(--checkbox-checked, var(--primary))', border_color: 'var(--checkbox-checked, var(--primary))' },
        error: { border_color: 'var(--error)' }, disabled: { opacity: .5 } } };

function compile(reverse = false) {
    const compiler = createPresetCompiler();
    const sources = [{ w: 32, states: { disabled: { opacity: .4 } } }, box, checkbox];
    for (const props of reverse ? [...sources].reverse() : sources)
        compiler.collect({ tiers: ['base'], complete: true, props });
    return compiler.render(starterFrontend.responsive);
}

test('complete programs carry the first global group rank, including an unselected earlier representative', async () => {
    const output = compile();
    const complete = output.entries.filter(entry => entry.whole || entry.surface);
    const member = (opacity: string) => complete.find(entry => {
        const slots = programSlots(entry.anchor, entry);
        return slots.some(slot => slot.tier === 'base' && slot.property === (opacity === '0.4' ? 'gap' : 'border-radius')) &&
            slots.some(slot => slot.tier === 'disabled' && slot.property === 'opacity' && slot.value === opacity);
    })!;
    const low = member('0.4'), high = member('0.5');
    assert.ok(low && high);
    const earlier = complete.find(entry => {
        const slots = programSlots(entry.anchor, entry);
        return slots.some(slot => slot.tier === 'base' && slot.property === 'width') &&
            slots.some(slot => slot.tier === 'disabled' && slot.value === '0.4');
    })!;
    assert.ok(earlier, 'the width role is an earlier unselected representative');
    for (const target of ['root', 'field'] as const) {
        const lowRank = presetProgramBlockOrder(low, target, 'disabled', 'a');
        const highRank = presetProgramBlockOrder(high, target, 'disabled', 'a');
        assert.equal(lowRank, presetProgramBlockOrder(earlier, target, 'disabled', 'a'));
        assert.ok(lowRank !== undefined && highRank !== undefined && lowRank < highRank);
        assert.equal(presetProgramBlockOrder(low, target, 'disabled', 'd'), undefined,
            'equal whole bands retain their single compressed all-band rank');
    }
    assert.ok(output.entries.filter(entry => !entry.whole && !entry.surface).every(entry => !entry.order));
    const reverse = compile(true);
    assert.equal(reverse.version, output.version);
    assert.deepEqual(reverse.entries, output.entries, 'collection order cannot change static group order');
    const js = ts.transpileModule(output.ts, { compilerOptions: { module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022 } }).outputText;
    const generated = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
    assert.deepEqual(JSON.parse(JSON.stringify(generated.compiledPresetEntries)),
        Object.fromEntries(output.entries.map(entry => [entry.id, entry])), 'packed metadata survives code generation');
});

test('mixed complete tiers carry ranks for their original bands rather than a synthetic all-band group', () => {
    const compiler = createPresetCompiler();
    compiler.collect({ tiers: ['base'], complete: true, props: { gap: 8, p: [4, 8, 12] } });
    const output = compiler.render(starterFrontend.responsive);
    const entry = output.entries.find(entry => entry.whole && programSlots(entry.anchor, entry).length > 3)!;
    assert.ok(entry);
    for (const target of ['root', 'field'] as const) {
        assert.equal(presetProgramBlockOrder(entry, target, 'base', 'a'), undefined);
        for (const band of ['d', 'm', 't'] as const)
            assert.equal(typeof presetProgramBlockOrder(entry, target, 'base', band), 'number');
    }
});
