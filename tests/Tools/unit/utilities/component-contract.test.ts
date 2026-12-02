import assert from 'node:assert/strict';
import test from 'node:test';
import { extractUtilityRules } from '../../../../tools/utilities/extract';

test('component hook preserves the pure resolver source-admission contract through an alias', () => {
    function candidates(name: string) {
        const output: unknown[] = [];
        extractUtilityRules([{ file: '/fixture/Field.tsx', text: `
            import { ${name} as resolveAppearance } from './appearance';
            function Field(props) { return resolveAppearance(props, {
                target: 'field', nativeOnly: ['rows'], defaults: { gap: 4 }
            }); }
            const field = <Field font="caption" p={8} states={{ hover: { opacity: .5 } }} />;
        ` }], {}, candidate => output.push(candidate));
        return output;
    }
    const canonical = candidates('resolvePresetProps');
    assert.ok(canonical.some(value => !!(value as { surface?: unknown }).surface));
    assert.deepEqual(candidates('usePresetProps'), canonical);
});
