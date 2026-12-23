import type { PresetSlot } from './PresetPlan';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_TIERS } from './Preset.config';

export type CompiledProgram = Readonly<{ id: string; rest: readonly string[]; whole?: Readonly<Record<string, number>>;
    surface?: true; targets?: readonly ('root' | 'field')[];
    /** Flattened [emitted lane, first global block-group ordinal] pairs.
     * Only complete programs have block groups; property programs keep their own ordering. */
    order?: readonly number[] }>;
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

/** The same stable lane index owns canonical fallback markers and the packed
 * manifest key. Preserve the lane index across fallback schema migrations. */
export function laneKey(band: PresetSlot['band'], tier: string, property: string): string {
    const index = ((band === 'a' ? PRESET_BANDS.length : PRESET_BANDS.indexOf(band)) * PRESET_TIERS.length +
        tierPositions.get(tier)!) * PRESET_PROPERTIES.length + propertyPositions.get(property)!;
    return index.toString(36);
}

export function decodeLaneIndex(raw: string): number | undefined {
    if (!/^[0-9a-z]+$/.test(raw)) return undefined;
    const index = parseInt(raw, 36);
    return index.toString(36) === raw && index < (PRESET_BANDS.length + 1) * PRESET_TIERS.length * PRESET_PROPERTIES.length
        ? index : undefined;
}

export function decodeLane(raw: string, value: string): PresetSlot | undefined {
    const index = decodeLaneIndex(raw);
    if (index === undefined) return undefined;
    const property = PRESET_PROPERTIES[index % PRESET_PROPERTIES.length]!;
    const tier = PRESET_TIERS[Math.floor(index / PRESET_PROPERTIES.length) % PRESET_TIERS.length]!;
    const band = PRESET_BANDS[Math.floor(index / (PRESET_PROPERTIES.length * PRESET_TIERS.length))] ?? 'a';
    return { band, tier, property, value };
}

export const markerPrefix = (target: 'root' | 'field', compact: boolean) =>
    compact ? (target === 'field' ? 'duvF' : 'duvR') : (target === 'field' ? 'ui_pm2_f' : 'ui_pm2_r');

export function literal(entry: unknown): boolean {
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
export function nativeStyleData(value: object): boolean {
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
