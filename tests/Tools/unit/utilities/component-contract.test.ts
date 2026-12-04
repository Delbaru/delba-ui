import assert from 'node:assert/strict';
import test from 'node:test';
import { extractUtilityRules } from '../../../../tools/utilities/extract';

test('component hook preserves the pure resolver source-admission contract through an alias', () => {
    function candidates(name: string, derivedState = '') {
        const output: unknown[] = [];
        extractUtilityRules([{ file: '/fixture/Field.tsx', text: `
            import { ${name} as resolveAppearance } from './core/Preset';
            function Field(props) { return resolveAppearance(props, {
                target: 'field', nativeOnly: ['rows'], defaults: { gap: 4 }
            }${derivedState}); }
            const field = <Field font="caption" p={8} states={{ hover: { opacity: .5 } }} />;
        ` }], {}, candidate => output.push(candidate));
        return output;
    }
    const canonical = candidates('resolve');
    assert.ok(canonical.some(value => !!(value as { surface?: unknown }).surface));
    assert.deepEqual(candidates('usePresetProps'), canonical);
    assert.deepEqual(candidates('usePresetProps', ', derivedState()'), canonical);
});


test('canonical namespace admission follows the imported frontend owner and ignores unrelated resolve', () => {
    const candidates = (call: string, imports: string) => {
        const output: { surface?: unknown }[] = [];
        extractUtilityRules([{ file: '/fixture/Field.tsx', text: `
            ${imports}
            function Field(props) { return ${call}(props); }
            const field = <Field gap={8} />;
        ` }], {}, candidate => output.push(candidate));
        return output.filter(candidate => candidate.surface);
    };
    assert.ok(candidates('f.preset.resolve', "import { frontend as f } from '@delba/frontend';").length > 0);
    assert.equal(candidates('resolve', "import { resolve } from './data';").length, 0);
    assert.equal(candidates('f.preset.resolve', "import { frontend as f } from './data';").length, 0);
});

test('canonical namespace preset types establish static role ownership', () => {
    const output: { complete?: boolean; tiers: readonly string[]; props: Record<string, unknown> }[] = [];
    extractUtilityRules([{ file: '/fixture/Role.tsx', text: `
        import { frontend as f } from '@delba/frontend';
        const quiet = { gap: 8 } satisfies f.preset.Style<f.button.Props>;
    ` }], {}, candidate => output.push(candidate));
    assert.ok(output.some(candidate => candidate.complete && candidate.tiers.includes('base') && candidate.props.gap === 8));
});
