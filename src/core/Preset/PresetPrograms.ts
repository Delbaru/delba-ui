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

/** The same stable lane index owns canonical fallback markers and the packed
 * manifest key. Keep fallback names unchanged across compiler generations. */
function laneKey(band: PresetSlot['band'], tier: string, property: string): string {
    const index = ((band === 'a' ? PRESET_BANDS.length : PRESET_BANDS.indexOf(band)) * PRESET_TIERS.length +
        tierPositions.get(tier)!) * PRESET_PROPERTIES.length + propertyPositions.get(property)!;
    return index.toString(36);
}

function decodeLane(raw: string, value: string): PresetSlot | undefined {
    if (!/^[0-9a-z]+$/.test(raw)) return undefined;
    const index = parseInt(raw, 36);
    if (index.toString(36) !== raw || index >= (PRESET_BANDS.length + 1) * PRESET_TIERS.length * PRESET_PROPERTIES.length) return undefined;
    const property = PRESET_PROPERTIES[index % PRESET_PROPERTIES.length]!;
    const tier = PRESET_TIERS[Math.floor(index / PRESET_PROPERTIES.length) % PRESET_TIERS.length]!;
    const band = [...PRESET_BANDS, 'a' as const][Math.floor(index / (PRESET_PROPERTIES.length * PRESET_TIERS.length))]!;
    return { band, tier, property, value };
}

export function presetMarkerName(band: PresetSlot['band'], tier: string, property: string, target: 'root' | 'field'): string {
    return 'ui_pm2_' + (target === 'field' ? 'f' : 'r') + laneKey(band, tier, property);
}

export function presetVariableSlot(name: string, value: string, target: 'root' | 'field'): PresetSlot | undefined {
    const prefix = target === 'field' ? '--ui_pm2_f' : '--ui_pm2_r';
    return name.startsWith(prefix) ? decodeLane(name.slice(prefix.length), value) : undefined;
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

/** Exact content equality; a compact lane replaces repeated band, tier and
 * property strings. Split only the first colon: CSS values retain every byte. */
export const presetSlotKey = (slot: PresetSlot): string =>
    laneKey(slot.band, slot.tier, slot.property) + ':' + slot.value;

const programPrefix = (target: 'root' | 'field') => target === 'field' ? 'duF_' : 'duR_';

export function compiledPresetClass(id: string, target: 'root' | 'field'): string {
    return programPrefix(target) + id;
}

/** Eight base64url digits encode the original 48-bit identity budget. */
export function compiledPresetId(name: string, target: 'root' | 'field'): string | undefined {
    const prefix = programPrefix(target);
    if (!name.startsWith(prefix)) return undefined;
    const id = name.slice(prefix.length);
    return /^[A-Za-z0-9_-]{8}$/.test(id) ? id : undefined;
}

/** Previous schema classes are only stripped on recomposition, never
 * reconstructed or emitted by the current compiler. */
export function ownsCompiledPresetClass(name: string, target: 'root' | 'field'): boolean {
    const retired = target === 'field' ? 'ui_preset_F_' : 'ui_preset_R_';
    return compiledPresetId(name, target) !== undefined ||
        (name.startsWith(retired) && /^[a-f0-9]{12}(?:_[0-9a-z]+)?$/.test(name.slice(retired.length)));
}

export function programSlots(anchor: string, program: CompiledProgram): PresetSlot[] {
    return [anchor, ...program.rest].map(key => {
        const separator = key.indexOf(':');
        const slot = separator < 0 ? undefined : decodeLane(key.slice(0, separator), key.slice(separator + 1));
        if (!slot) throw new Error('Invalid compiled Preset slot key');
        return slot;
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
