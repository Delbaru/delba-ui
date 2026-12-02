import type { PresetSlot } from './PresetPlan';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_TIERS } from './Preset.config';

export type CompiledProgram = Readonly<{ id: string; rest: readonly string[]; whole?: Readonly<Record<string, number>>;
    surface?: true; targets?: readonly ('root' | 'field')[];
    /** Flattened [emitted lane, first global block-group ordinal] pairs.
     * Only complete programs have block groups; property programs keep their own ordering. */
    order?: readonly number[] }>;
export type CompiledPrograms = Readonly<Record<string, readonly CompiledProgram[] | undefined>>;
export type CompiledAtoms = Readonly<Record<string, readonly Omit<PresetSlot, 'tier'>[] | undefined>>;
export type CompiledProgramEntry = CompiledProgram & Readonly<{ anchor: string }>;
export type CompiledBundle = Readonly<{ id: string; target: 'root' | 'field'; members: readonly string[] }>;
export type CompiledBundles = Readonly<Record<string, CompiledBundle | undefined>>;
export type PresetBroadcast = Readonly<Record<string, true | undefined>>;
export type CompiledSurface = Readonly<{ id: string; preset: Readonly<Record<string, string>>; instance: Readonly<Record<string, string>>;
    presetStates: Readonly<Record<string, Readonly<Record<string, string>>>>;
    instanceStates: Readonly<Record<string, Readonly<Record<string, string>>>>;
    target: 'root' | 'field'; nativeOnly: readonly string[] }>;
const propertyPositions = new Map<string, number>(PRESET_PROPERTIES.map((name, index) => [name, index]));
const tierPositions = new Map<string, number>(PRESET_TIERS.map((name, index) => [name, index]));

/** Complete blocks are grouped after whole-tier band compression. Root and
 * field can have different first representatives in the compiler inventory. */
export function presetProgramBlockLane(target: 'root' | 'field', tier: string, band: PresetSlot['band']): number {
    const tierIndex = tierPositions.get(tier);
    if (tierIndex === undefined) throw new Error('Invalid Preset block tier');
    const bandIndex = band === 'a' ? 0 : PRESET_BANDS.indexOf(band) + 1;
    return (tierIndex * 4 + bandIndex) * 2 + (target === 'field' ? 1 : 0);
}

export function presetProgramBlockOrder(program: CompiledProgram, target: 'root' | 'field',
    tier: string, band: PresetSlot['band']): number | undefined {
    const lane = presetProgramBlockLane(target, tier, band);
    for (let index = 0; index < (program.order?.length ?? 0); index += 2)
        if (program.order![index] === lane) return program.order![index + 1];
    return undefined;
}
export const PRESET_ROOT_CLASS = 'ui_Preset';
export const PRESET_FIELD_CLASS = 'ui_Field';
/** CSS module hashes are delivery details. These disjoint roots keep both public paths composable. */
export const presetRootClass = (version: string, mode: 'canonical' | 'surface'): string =>
    (mode === 'surface' ? 'duPS_' : 'duPC_') + version;
export const ownsPresetRootClass = (name: string): boolean => /^duP[CS]_[0-9a-f]{12}$/.test(name);

/** Stale HMR CSS still owns its fallback selectors. Program admission remains separately version-fenced. */
export function presetStylesRootClass(styles: Readonly<Record<string, string>>, version: string,
    mode: 'canonical' | 'surface'): string {
    const actual = styles['Version_' + version] ? version :
        Object.keys(styles).find(name => /^Version_[0-9a-f]{12}$/.test(name))?.slice('Version_'.length) ?? version;
    return presetRootClass(actual, mode);
}
/** Exported by the actual CSS module, not inferred from the TS manifest. */
export const PRESET_FALLBACK_SCHEMA = 'Fallback_3';

/** The same stable lane index owns canonical fallback markers and the packed
 * manifest key. Preserve the lane index across fallback schema migrations. */
function laneKey(band: PresetSlot['band'], tier: string, property: string): string {
    const index = ((band === 'a' ? PRESET_BANDS.length : PRESET_BANDS.indexOf(band)) * PRESET_TIERS.length +
        tierPositions.get(tier)!) * PRESET_PROPERTIES.length + propertyPositions.get(property)!;
    return index.toString(36);
}

function decodeLaneIndex(raw: string): number | undefined {
    if (!/^[0-9a-z]+$/.test(raw)) return undefined;
    const index = parseInt(raw, 36);
    return index.toString(36) === raw && index < (PRESET_BANDS.length + 1) * PRESET_TIERS.length * PRESET_PROPERTIES.length
        ? index : undefined;
}

function decodeLane(raw: string, value: string): PresetSlot | undefined {
    const index = decodeLaneIndex(raw);
    if (index === undefined) return undefined;
    const property = PRESET_PROPERTIES[index % PRESET_PROPERTIES.length]!;
    const tier = PRESET_TIERS[Math.floor(index / PRESET_PROPERTIES.length) % PRESET_TIERS.length]!;
    const band = PRESET_BANDS[Math.floor(index / (PRESET_PROPERTIES.length * PRESET_TIERS.length))] ?? 'a';
    return { band, tier, property, value };
}

const markerPrefix = (target: 'root' | 'field', compact: boolean) =>
    compact ? (target === 'field' ? 'duvF' : 'duvR') : (target === 'field' ? 'ui_pm2_f' : 'ui_pm2_r');

export function presetMarkerName(band: PresetSlot['band'], tier: string, property: string,
    target: 'root' | 'field', compact = true): string {
    return markerPrefix(target, compact) + laneKey(band, tier, property);
}

export function ownsPresetMarker(name: string, target: 'root' | 'field'): boolean {
    const compact = markerPrefix(target, true);
    if (name.startsWith(compact)) return decodeLaneIndex(name.slice(compact.length)) !== undefined;
    const legacy = markerPrefix(target, false);
    return name.startsWith(legacy) && decodeLaneIndex(name.slice(legacy.length)) !== undefined;
}

export function ownsPresetVariable(name: string, target: 'root' | 'field'): boolean {
    return name.startsWith('--') && ownsPresetMarker(name.slice(2), target);
}

export function presetVariableSlot(name: string, value: string, target: 'root' | 'field'): PresetSlot | undefined {
    const compact = '--' + markerPrefix(target, true);
    if (name.startsWith(compact)) return decodeLane(name.slice(compact.length), value);
    const legacy = '--' + markerPrefix(target, false);
    return name.startsWith(legacy) ? decodeLane(name.slice(legacy.length), value) : undefined;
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

/** Native inline data does not contribute Preset declarations. Its proof must
 * exclude indirect custom-property dependencies as well as private transport:
 * an external var() can itself resolve to a private Preset variable. */
function nativeStyleData(value: object): boolean {
    try {
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== null && prototype !== Object.prototype) return false;
        for (const name of Reflect.ownKeys(value)) {
            if (typeof name !== 'string' || !/^(?:--)?[a-zA-Z][a-zA-Z0-9_-]*$/.test(name) ||
                /^--(?:duv|ui_pm2|ui-preset|ui-field-token-|preset-)/i.test(name)) return false;
            const descriptor = Object.getOwnPropertyDescriptor(value, name);
            if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) return false;
            const entry: unknown = descriptor.value;
            if (entry === null || entry === undefined || typeof entry === 'boolean') continue;
            if (typeof entry === 'number') {
                if (!Number.isFinite(entry)) return false;
                continue;
            }
            if (typeof entry !== 'string' || /\\|\/\*|\*\/|var\s*\(|--(?:duv|ui_pm2|ui-preset|ui-field-token-|preset-)/i.test(entry)) return false;
        }
        return true;
    } catch {
        // Exotic objects which cannot be inspected keep the ordinary planner.
        return false;
    }
}

/** The source generator admits finite literal data. Proven native style is a
 * zero-slot transport atom: its values never enter the program identity. */
export function presetValueKey(name: string, value: unknown): string | undefined {
    if (name === 'style' && value !== null && typeof value === 'object' && !Array.isArray(value))
        return nativeStyleData(value) ? '["style",{}]' : undefined;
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

/** Exact delivery tokens, not a hash of the input props. Compiler and executor
 * use the same fallback expansion including the old CSS-wide keyword policy. */
export function presetFallbackMarkers(slot: PresetSlot, target: 'root' | 'field',
    broadcast: PresetBroadcast, currentVersion: boolean, compact = true): string[] {
    const common = slot.band === 'a' && currentVersion &&
        broadcast[slot.tier + '\u001f' + slot.property] &&
        !/^(inherit|initial|unset|revert|revert-layer)$/.test(slot.value);
    const bands = slot.band === 'a' && !common ? PRESET_BANDS : [slot.band];
    return bands.map(band => presetMarkerName(band, slot.tier, slot.property, target, compact));
}

export function presetBundleKey(members: readonly string[], target: 'root' | 'field'): string {
    return target + ':' + [...members].sort().join(' ');
}

/** Replace an exact set of already-selected delivery tokens with a single
 * selector alias. No admission changes, no runtime stylesheet/registry. */
export function compactPresetClasses(members: readonly string[], bundles: CompiledBundles,
    target: 'root' | 'field', currentVersion: boolean): readonly string[] {
    if (!currentVersion || members.length < 2) return members;
    const bundle = bundles[presetBundleKey(members, target)];
    return bundle?.target === target ? [compiledPresetClass(bundle.id, target)] : members;
}

/** Expand only compiler-owned aliases for composition and diagnostic tooling. */
export function expandPresetClass(name: string, target: 'root' | 'field', entries: CompiledBundles): readonly string[] {
    const id = compiledPresetId(name, target);
    const bundle = id === undefined ? undefined : entries[id];
    return bundle?.target === target ? bundle.members : [name];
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
