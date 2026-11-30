import type { PresetSlot } from './PresetPlan';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_TIERS } from './Preset.config';

export type CompiledProgram = Readonly<{ id: string; rest: readonly string[]; whole?: Readonly<Record<string, number>>;
    surface?: true; targets?: readonly ('root' | 'field')[] }>;
export type CompiledPrograms = Readonly<Record<string, readonly CompiledProgram[] | undefined>>;
export type CompiledAtoms = Readonly<Record<string, readonly Omit<PresetSlot, 'tier'>[] | undefined>>;
export type CompiledProgramEntry = CompiledProgram & Readonly<{ anchor: string }>;
export type CompiledSurface = Readonly<{ id: string; preset: Readonly<Record<string, string>>; instance: Readonly<Record<string, string>>;
    presetStates: Readonly<Record<string, Readonly<Record<string, string>>>>;
    instanceStates: Readonly<Record<string, Readonly<Record<string, string>>>>;
    target: 'root' | 'field'; nativeOnly: readonly string[] }>;
const propertyPositions = new Map<string, number>(PRESET_PROPERTIES.map((name, index) => [name, index]));
const tierPositions = new Map<string, number>(PRESET_TIERS.map((name, index) => [name, index]));
export const PRESET_ROOT_CLASS = 'ui_Preset';
export const PRESET_FIELD_CLASS = 'ui_Field';

/** Compact canonical fallback markers; schema order is shared with Sass. */
export function presetMarkerName(band: PresetSlot['band'], tier: string, property: string, target: 'root' | 'field'): string {
    const index = ((band === 'a' ? PRESET_BANDS.length : PRESET_BANDS.indexOf(band)) * PRESET_TIERS.length + tierPositions.get(tier)!) * PRESET_PROPERTIES.length + propertyPositions.get(property)!;
    return 'ui_pm2_' + (target === 'field' ? 'f' : 'r') + index.toString(36);
}

export function presetVariableSlot(name: string, value: string, target: 'root' | 'field'): PresetSlot | undefined {
    const prefix = target === 'field' ? '--ui_pm2_f' : '--ui_pm2_r';
    if (!name.startsWith(prefix)) return undefined;
    const raw = name.slice(prefix.length);
    if (!/^[0-9a-z]+$/.test(raw)) return undefined;
    const index = parseInt(raw, 36);
    if (index.toString(36) !== raw || index >= (PRESET_BANDS.length + 1) * PRESET_TIERS.length * PRESET_PROPERTIES.length) return undefined;
    const property = PRESET_PROPERTIES[index % PRESET_PROPERTIES.length]!;
    const tier = PRESET_TIERS[Math.floor(index / PRESET_PROPERTIES.length) % PRESET_TIERS.length]!;
    const band = [...PRESET_BANDS, 'a' as const][Math.floor(index / (PRESET_PROPERTIES.length * PRESET_TIERS.length))]!;
    return { band, tier, property, value };
}

function literal(entry: unknown): boolean {
    if (entry === null || typeof entry === 'string' || typeof entry === 'boolean') return true;
    if (typeof entry === 'number') return Number.isFinite(entry);
    if (!Array.isArray(entry)) return false;
    // Indexed reads also reject sparse arrays, without copying each responsive
    // or nested shorthand tuple merely to validate an admission attempt.
    for (let index = 0; index < entry.length; index++) if (!literal(entry[index])) return false;
    return true;
}

/** The source generator admits only finite primitive data, never arbitrary objects. */
export function presetValueKey(name: string, value: unknown): string | undefined {
    if (!literal(value)) return undefined;
    // Responsive broadcast syntax and a scalar have identical semantics.
    // Nested shorthand tuples retain their authored structure.
    const raw = Array.isArray(value) && value.length === 3 && !Array.isArray(value[0]) &&
        value[0] === value[1] && value[0] === value[2] ? value[0] : value;
    return JSON.stringify([name, raw]);
}

/** Content equality, rather than object identity or a hash, proves admission. */
export const presetSlotKey = (slot: PresetSlot): string =>
    `${slot.band}\u001f${slot.tier}\u001f${slot.property}\u001f${slot.value}`;

export function compiledPresetClass(id: string, target: 'root' | 'field'): string {
    return (target === 'field' ? 'ui_preset_F_' : 'ui_preset_R_') + id;
}

export function programSlots(anchor: string, program: CompiledProgram): PresetSlot[] {
    return [anchor, ...program.rest].map(key => {
        const [band, tier, property, value] = key.split('\u001f') as [PresetSlot['band'], string, string, string];
        return { band: band as PresetSlot['band'], tier, property, value };
    });
}

/** Ready CSS groups cover disjoint surviving declarations. Missing stylesheet
 * classes (including a stale HMR output) leave their declarations to fallback. */
export function selectPresetPrograms(slots: readonly PresetSlot[], programs: CompiledPrograms,
    styles: Readonly<Record<string, string>>, target: 'root' | 'field', version: string) {
    if (!slots.length) return { classes: [] as string[], remaining: [] as PresetSlot[] };
    if (!styles['Version_' + version]) return { classes: [] as string[], remaining: [...slots] };
    const keys = slots.map(presetSlotKey);
    const anchors = keys.filter(key => programs[key]?.length).sort();
    if (!anchors.length) return { classes: [] as string[], remaining: [...slots] };
    const remaining = new Map(keys.map((key, index) => [key, slots[index]!]));
    const tierCounts = new Map<string, number>();
    for (const slot of slots) tierCounts.set(slot.tier, (tierCounts.get(slot.tier) ?? 0) + 1);
    const classes: string[] = [];
    // A whole surface owns the complete plan. A reusable role owns complete
    // tiers; individual utility vectors retain canonical property ordering.
    const candidates: { key: string; program: CompiledProgram }[] = [];
    // The remaining set only shrinks. Reject impossible candidates before
    // allocating/sorting them, particularly common anchors in dynamic props.
    for (const key of anchors) for (const program of programs[key] ?? []) {
        if (program.targets && !program.targets.includes(target)) continue;
        if (program.surface && program.rest.length + 1 !== slots.length) continue;
        if (program.whole && Object.entries(program.whole).some(([tier, count]) => tierCounts.get(tier) !== count)) continue;
        if (program.rest.length >= remaining.size || !program.rest.every(member => remaining.has(member))) continue;
        candidates.push({ key, program });
    }
    candidates.sort((a, b) => b.program.rest.length - a.program.rest.length || a.program.id.localeCompare(b.program.id));
    for (const { key, program } of candidates) {
        if (program.surface && classes.length) continue;
        if (!remaining.has(key) || program.rest.length >= remaining.size ||
            !program.rest.every(member => remaining.has(member))) continue;
        classes.push(compiledPresetClass(program.id, target));
        remaining.delete(key);
        for (const member of program.rest) remaining.delete(member);
    }
    return { classes, remaining: [...remaining.values()] };
}
