import { compiledPresetPrograms, compiledPresetBundleEntries } from '#frontend-generated/Preset/Preset.generated';
import { compiledPresetClass, expandPresetClass, programSlots, presetMarkerName } from '../../../src/core/Preset/PresetPrograms';

/** Assert semantic declarations through either supported delivery channel. */
export function hasPresetDeclaration(
    tag: string,
    target: 'root' | 'field',
    tier: string,
    property: string,
    value: string,
): boolean {
    const classes = new Set((tag.match(/class="([^"]*)"/)?.[1]?.split(/\s+/) ?? [])
        .flatMap(name => expandPresetClass(name, target, compiledPresetBundleEntries)));
    return (['d', 'm', 't'] as const).every(band => {
        if (tag.includes(`--${presetMarkerName(band, tier, property, target)}:${value}`)) return true;
        if (tag.includes(`--${presetMarkerName('a', tier, property, target)}:${value}`)) return true;
        return Object.entries(compiledPresetPrograms).some(([anchor, programs]) =>
            programs?.some(program => classes.has(compiledPresetClass(program.id, target)) &&
                programSlots(anchor, program).some(slot =>
                    (slot.band === 'a' || slot.band === band) && slot.tier === tier &&
                    slot.property === property && slot.value === value)));
    });
}
