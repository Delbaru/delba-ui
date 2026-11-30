import { TYPOGRAPHY_FIELDS, textToken } from '../base/typography';
import { resolveResponsive } from '../base/responsive';
import { resolveUtility, UTILITIES } from '../utilities/registry';
import type { UtilityEntry } from '../utilities/keys';
import { presetValueKey, type CompiledAtoms } from './PresetPrograms';
import { PRESET_BANDS, PRESET_STATES, PRESET_NATIVE_VISUAL, PRESET_PROPERTIES } from './Preset.config';

export type VisualProps = Record<string, unknown>;
type Props = VisualProps;
type Band = (typeof PRESET_BANDS)[number];
type Declarations = Map<string, string>;

const nativeVisual = new Set<string>(PRESET_NATIVE_VISUAL);
const declarationOrder = new Map<string, number>();
for (const name of ['variant', 'font', ...UTILITIES.map(utility => utility.name)]) {
    if (!declarationOrder.has(name)) declarationOrder.set(name, declarationOrder.size);
}
const declarationNames = [...declarationOrder.keys()];
const ordinaryProperties: Readonly<Record<string, string>> = {
    opacity: 'opacity',
    cursor: 'cursor',
    overflow: 'overflow',
    overflowX: 'overflow-x',
    overflowY: 'overflow-y',
    zIndex: 'z-index',
    boxShadow: 'box-shadow',
};
const ordinaryProperty = (name: string): string | undefined =>
    Object.prototype.hasOwnProperty.call(ordinaryProperties, name)
        ? ordinaryProperties[name]
        : undefined;

export const isObject = (value: unknown): value is Props =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
const visualUtility = (name: string) =>
    resolveUtility(name === 'alignItems' ? 'align' : name === 'justifyContent' ? 'justify' : name);
export const definedProps = (value: object): Props =>
    Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

export function isPresetVisualProperty(name: string): boolean {
    return Boolean(visualUtility(name) || ordinaryProperty(name) || nativeVisual.has(name));
}

export function visualProps(value: Props): Props {
    return Object.fromEntries(
        Object.entries(value).filter(
            ([name]) => isPresetVisualProperty(name),
        ),
    );
}

function declarations(name: string, entry: unknown, band: Band): Declarations {
    const result: Declarations = new Map();
    if (entry === undefined || entry === null) return result;
    if (name === 'text' || name === 'variant' || name === 'font') {
        if (entry === 'inherit') {
            result.set('font', 'inherit');
            result.set('text-transform', 'inherit');
            result.set('letter-spacing', 'inherit');
        } else if (typeof entry === 'string') {
            const fields = TYPOGRAPHY_FIELDS as Readonly<
                Record<string, Readonly<Record<'desktop' | 'mobile' | 'tablet', readonly string[]>>>
            >;
            const fieldBand = { d: 'desktop', m: 'mobile', t: 'tablet' } as const;
            for (const property of fields[entry]?.[fieldBand[band]] ?? []) {
                result.set(property, `var(--type-${textToken(entry)}-${property})`);
            }
        }
        return result;
    }
    const utility = visualUtility(name);
    if (utility) {
        let value = typeof entry === 'boolean' ? String(entry) : entry;
        if ((name === 'dir' || name === 'wrap') && typeof value === 'string')
            value = value.replaceAll('-', '_');
        if (typeof value !== 'number' && typeof value !== 'string' && !Array.isArray(value))
            return result;
        // Formatting stays with the utility registry, including shorthand, RPX and enum values.
        const declaration = utility.declare(value as UtilityEntry);
        if (!declaration) return result;
        const separator = declaration.indexOf(':');
        if (separator < 0) return result;
        const property = declaration.slice(0, separator).trim();
        const formatted = declaration.slice(separator + 1).trim();
        const formattedValue = formatted.replace(/\s*!important$/, '');
        // `inherit` on a custom property inherits that variable's tier, not the
        // parent's actual color. On the color property currentColor means inherit.
        result.set(property, property === 'color' && formattedValue.toLowerCase() === 'inherit' ? 'currentColor' : formattedValue);
        return result;
    }
    const property = ordinaryProperty(name);
    if (property && (typeof entry === 'string' || typeof entry === 'number')) {
        if (typeof entry !== 'number' || Number.isFinite(entry))
            result.set(property, String(entry));
    }
    return result;
}


const supported = new Set<string>(PRESET_PROPERTIES);
export type PresetSlot = Readonly<{ band: Band | 'a'; tier: string; property: string; value: string }>;
type Bands = readonly [Declarations, Declarations, Declarations];
const makeBands = (): [Declarations, Declarations, Declarations] => [new Map(), new Map(), new Map()];

/** Visit authored keys once, resolve a tuple once, and format broadcast values
 * once. Typography can have different fields per band and stays band-aware.
 * Raw states retain getter/non-enumerable registry semantics. */
function declarationBands(props: Props, rawState: boolean, omitted: readonly string[], atoms?: CompiledAtoms): Bands {
    const result = makeBands();
    const own = Object.keys(props);
    const ordered = rawState
        ? [...declarationNames, ...own.filter(name => !declarationOrder.has(name))]
        : own.sort((left, right) =>
            (declarationOrder.get(left) ?? declarationOrder.size) - (declarationOrder.get(right) ?? declarationOrder.size));
    for (const name of ordered) {
        if (omitted.includes(name) || name === 'states' || name === 'preset') continue;
        const value = props[name];
        if (value === undefined) continue;
        if (name !== 'variant' && name !== 'font' && !visualUtility(name) && !ordinaryProperty(name)) continue;
        const key = atoms ? presetValueKey(name, value) : undefined;
        const compiled = key === undefined ? undefined : atoms?.[key];
        if (compiled !== undefined) {
            for (const slot of compiled) PRESET_BANDS.forEach((band, index) => {
                if (slot.band === 'a' || slot.band === band) result[index]!.set(slot.property, slot.value);
            });
            continue;
        }
        const entries = resolveResponsive(value);
        const typography = name === 'text' || name === 'variant' || name === 'font';
        const same = !typography && entries[0] === entries[1] && entries[0] === entries[2];
        const common = same ? declarations(name, entries[0], 'd') : undefined;
        PRESET_BANDS.forEach((band, index) => {
            for (const [property, formatted] of common ?? declarations(name, entries[index], band)) {
                if (supported.has(property)) result[index]!.set(property, formatted);
            }
        });
    }
    return result;
}

/** Exact duplicate declarations in a lower tier never win the cascade.
 * Do not compare shorthand to longhand or remove a nonidentical declaration. */
function withoutDuplicates(lower: Bands, upper: Bands): Bands {
    const remove = (values: Declarations, index: number) => new Map([...values].filter(([property, value]) =>
        upper[index]!.get(property) !== value));
    return [remove(lower[0], 0), remove(lower[1], 1), remove(lower[2], 2)];
}

/** 'a' means all three original media bands, not a new viewport policy.
 * Null/missing is never converted to a desktop fallback. */
function compact(tier: string, values: Bands): PresetSlot[] {
    const properties = new Set(values.flatMap(map => [...map.keys()]));
    const slots: PresetSlot[] = [];
    for (const property of properties) {
        const d = values[0].get(property);
        const m = values[1].get(property);
        const t = values[2].get(property);
        if (d !== undefined && d === m && d === t) {
            slots.push({ band: 'a', tier, property, value: d });
            continue;
        }
        PRESET_BANDS.forEach((band, index) => {
            const value = values[index]!.get(property);
            if (value !== undefined) slots.push({ band, tier, property, value });
        });
    }
    return slots;
}

/** Both runtime and existing source generator use the same formatter. */
export function presetTierSlots(tier: string, props: Props, omitted: readonly string[] = []): PresetSlot[] {
    return compact(tier, declarationBands(props, false, omitted));
}

export function presetSlots(merged: Props, instance: Props, states: Record<string, Props>,
    explicitStates: Props, omitted: readonly string[] = [], atoms?: CompiledAtoms): PresetSlot[] {
    const explicit = declarationBands(instance, false, omitted, atoms);
    const slots = merged === instance ? [] : compact('base', withoutDuplicates(
        declarationBands(merged, false, omitted, atoms), explicit,
    ));
    slots.push(...compact('explicit', explicit));
    for (const name of PRESET_STATES) {
        const state = states[name];
        const override = explicitStates[name];
        if (!state && !isObject(override)) continue;
        if (!state && isObject(override)) {
            slots.push(...compact('explicit_' + name, declarationBands(override, true, omitted, atoms)));
            continue;
        }
        const lower = state ? declarationBands(state, false, omitted, atoms) : makeBands();
        const upper = isObject(override) ? declarationBands(override, true, omitted, atoms) : makeBands();
        slots.push(...compact(name, withoutDuplicates(lower, upper)), ...compact('explicit_' + name, upper));
    }
    return slots;
}

/** Recompose a previously resolved surface without keeping conflicting direct
 * classes. Fresh declarations replace the same old destination/tier/band. */
export function mergePresetSlots(previous: readonly PresetSlot[], fresh: readonly PresetSlot[]): PresetSlot[] {
    const tiers = new Map<string, [Declarations, Declarations, Declarations]>();
    for (const slot of [...previous, ...fresh]) {
        const bands = tiers.get(slot.tier) ?? makeBands();
        PRESET_BANDS.forEach((band, index) => {
            if (slot.band === 'a' || slot.band === band) bands[index]!.set(slot.property, slot.value);
        });
        tiers.set(slot.tier, bands);
    }
    return [...tiers].flatMap(([tier, bands]) => compact(tier, bands));
}
