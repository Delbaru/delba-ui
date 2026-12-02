import type { CompiledProgramEntry } from './PresetPrograms';
import { presetVariableSlot } from './PresetPrograms';
import type { PresetSlot } from './PresetPlan';

export type PresetSurfaceFallback = Readonly<{
    band: PresetSlot['band']; tier: string; property: string; marker: string;
}>;
/** A delivery plan contains admitted literals and variable names, never runtime CSS values.
 * It keeps the complete original program for band compression; the emitter
 * excludes the retained field typography group only after that operation. */
export type PresetSurfacePlan = Readonly<{
    className: string;
    identity: string;
    target: 'root' | 'field';
    version: string;
    programs: readonly CompiledProgramEntry[];
    fallback: readonly PresetSurfaceFallback[];
}>;
export type PresetSurfaceResource = Readonly<{ surfaces: readonly PresetSurfacePlan[] }>;

const prefix = (target: 'root' | 'field') => target === 'field' ? 'duSF_' : 'duSR_';

/** The suffix is deliberately reversible: pure recomposition never reads a mutable registry. */
export function presetSurfaceProgramIds(name: string, target: 'root' | 'field'): string[] | undefined {
    const start = prefix(target);
    if (!name.startsWith(start)) return;
    const tail = name.slice(start.length);
    if (!/^[a-f0-9]{16}(?:_[A-Za-z0-9_-]+)?$/.test(tail)) return;
    if (tail.length === 16) return [];
    const ids = tail.slice(17);
    if (ids.length % 8) return;
    return ids.match(/.{8}/g) ?? [];
}

export const ownsPresetSurfaceClass = (name: string, target: 'root' | 'field'): boolean =>
    presetSurfaceProgramIds(name, target) !== undefined;

// The resource owner compares identity/CSS for collisions. No global cache belongs in this pure module.
function identityHash(identity: string): string {
    let hash = 0xcbf29ce484222325n;
    for (let index = 0; index < identity.length; index++) {
        hash ^= BigInt(identity.charCodeAt(index));
        hash = BigInt.asUintN(64, hash * 0x100000001b3n);
    }
    return hash.toString(16).padStart(16, '0');
}

export function createPresetSurfacePlan(target: 'root' | 'field', version: string,
    selected: readonly CompiledProgramEntry[], markers: readonly string[]): PresetSurfacePlan {
    const programs = [...new Map(selected.map(program => [program.id, program])).values()]
        .sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    const fallback = [...new Set(markers)].sort().map(marker => {
        const slot = presetVariableSlot('--' + marker, '', target);
        if (!slot) throw new Error('Invalid Preset surface fallback marker');
        return { band: slot.band, tier: slot.tier, property: slot.property, marker };
    });
    const ids = programs.map(program => program.id);
    const identity = JSON.stringify(['surface-1', version, target, ids, fallback.map(slot => slot.marker)]);
    const className = prefix(target) + identityHash(identity) + (ids.length ? '_' + ids.join('') : '');
    return { className, identity, target, version, programs, fallback };
}
