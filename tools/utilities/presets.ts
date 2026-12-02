import { createHash } from 'node:crypto';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_FIELD_PROPERTIES, PRESET_STATES, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { definedProps, isObject, visualProps, presetSlots, presetTierSlots, type PresetSlot } from '../../src/core/Preset/PresetPlan';
import { presetSlotKey, presetValueKey, presetBundleKey, presetFallbackMarkers, ownsPresetMarker, selectPresetPrograms, compiledPresetClass, presetProgramBlockLane, type CompiledBundle, type CompiledBundles, type CompiledProgram, type CompiledAtoms, type CompiledSurface } from '../../src/core/Preset/PresetPrograms';
import type { PresetCandidate } from './extract';
import { TYPOGRAPHY_FIELDS } from '../../src/core/base/typography';
import { resolveUtility } from '../../src/core/utilities/registry';
import { emitPresetStyles, emitPresetStylesProof, presetMedia } from './preset-css';
import type { ResponsiveDefinition } from '../../src/core/base/responsive-definition';

/** Only generated safe CSS literals enter static programs; unknown values retain canonical support. */
function safeValue(value: string): boolean {
    if (value.length > 1024 || value.trim() !== value ||
        !/^[a-zA-Z0-9_#.,%() +*/-]+$/.test(value) ||
        /[\r\n]|\/\*|\*\/|\/\/|#\{|url\(|--preset-/i.test(value) ||
        /^(inherit|initial|unset|revert|revert-layer)$/i.test(value)) return false;
    let depth = 0;
    for (const char of value) {
        if (char === '(') depth++;
        else if (char === ')' && --depth < 0) return false;
    }
    return depth === 0;
}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
type Target = 'root' | 'field';
type Candidate = {
    keys: string[];
    slots: PresetSlot[];
    whole?: Record<string, number>;
    surface?: true;
    targets?: Set<Target>;
    utility?: true;
};
type SurfaceSource = { signature: string; candidate: PresetCandidate };

/** One finite source inventory owns ready programs, raw admission and CSS. */
export function createPresetCompiler() {
    const candidates = new Map<string, Candidate>();
    const atoms: Record<string, readonly Omit<PresetSlot, 'tier'>[]> = Object.create(null);
    const surfaces: SurfaceSource[] = [];
    // Source shapes are probes only; they never add literals/programs.
    const deliverySources: PresetCandidate[] = [];
    const surfaceOrigins = new Map<string, Set<string>>();
    const broadcast = new Set<string>();
    const broadcastOwners = new Set<string>();
    const typographyOverrides = new Set<string>();
    const typographyVectors: PresetSlot[][] = [];
    const metricProperties: Readonly<Record<string, string>> = {
        fontSize: 'font-size', fontWeight: 'font-weight', lineHeight: 'line-height',
        fontFamily: 'font-family', textTransform: 'text-transform', letterSpacing: 'letter-spacing',
    };
    const rememberTypographyOverrides = (props: Record<string, unknown>) => {
        for (const name of Object.keys(props)) {
            const property = metricProperties[name];
            if (Object.hasOwn(metricProperties, name) && property) typographyOverrides.add(property);
        }
        if (isObject(props.states)) for (const state of Object.values(props.states))
            if (isObject(state)) rememberTypographyOverrides(state);
    };
    // Authored keys own scalar lanes even when their value remains dynamic.
    const demand = (tier: string, props: Record<string, unknown>, omitted: readonly string[] = []) => {
        for (const [name, value] of Object.entries(visualProps(props))) {
            if (omitted.includes(name)) continue;
            const properties = new Set<string>();
            const probe = (entry: unknown) => {
                try { for (const slot of presetTierSlots(tier, { [name]: entry }, omitted)) properties.add(slot.property); }
                catch { /* Unknown authored values use the registry probes below. */ }
            };
            probe(value);
            if (!properties.size) {
                const utility = resolveUtility(name === 'alignItems' ? 'align' : name === 'justifyContent' ? 'justify' : name);
                for (const entry of utility?.domain ?? []) probe(entry);
                probe(0);
                probe('var(--ui-demand)');
                if (name === 'variant' || name === 'font' || name === 'text')
                    for (const role of Object.keys(TYPOGRAPHY_FIELDS)) probe(role);
            }
            for (const property of properties) broadcast.add(tier + '\u001f' + property);
        }
        if ((tier === 'base' || tier === 'explicit') && isObject(props.states))
            for (const state of PRESET_STATES) if (isObject(props.states[state]))
                demand(tier === 'explicit' ? 'explicit_' + state : state, props.states[state], omitted);
    };
    const add = (members: readonly PresetSlot[], kind?: 'role' | 'surface', target?: Target): string | undefined => {
        if (!members.length || members.some(slot => !safeValue(slot.value))) return undefined;
        const sorted = [...members].sort((a, b) => compare(presetSlotKey(a), presetSlotKey(b)));
        const keys = sorted.map(presetSlotKey);
        const signature = JSON.stringify(keys);
        const current = candidates.get(signature);
        const role = kind === 'role';
        const utility = kind === undefined;
        const generic = utility || current?.utility;
        const whole = generic ? undefined : role ? Object.fromEntries(PRESET_TIERS.flatMap(tier => {
            const count = members.filter(slot => slot.tier === tier).length;
            return count ? [[tier, count]] : [];
        })) : current?.whole;
        const isSurface = !whole && !generic && (kind === 'surface' || current?.surface);
        const targets = kind === 'role' || generic || current?.whole ? undefined : new Set(current?.targets ?? []);
        if (targets && target) targets.add(target);
        candidates.set(signature, {
            keys, slots: sorted,
            ...(whole ? { whole } : {}),
            ...(isSurface ? { surface: true as const } : {}),
            ...(generic ? { utility: true as const } : {}),
            ...(targets?.size ? { targets } : {}),
        });
        return signature;
    };
    const collectAtoms = (props: Record<string, unknown>) => {
        for (const [name, value] of Object.entries(props)) {
            if (name === 'states') {
                if (isObject(value)) for (const state of Object.values(value)) if (isObject(state)) collectAtoms(state);
                continue;
            }
            const key = presetValueKey(name, value);
            if (key === undefined || Object.hasOwn(atoms, key)) continue;
            try {
                const values = presetTierSlots('base', { [name]: value });
                if (values.every(slot => safeValue(slot.value))) atoms[key] = values.map(({ tier: _tier, ...slot }) => slot);
            } catch { /* Invalid source shapes remain owned by the runtime formatter. */ }
        }
    };
    const raw = (props: Record<string, unknown>, omitted: readonly string[] = []): Record<string, string> | undefined => {
        const result: Record<string, string> = {};
        for (const [name, value] of Object.entries(definedProps(visualProps(props)))) {
            if (omitted.includes(name)) continue;
            const key = presetValueKey(name, value);
            if (key === undefined || atoms[key] === undefined) return undefined;
            result[name] = key;
        }
        return result;
    };
    const rawStates = (value: unknown, omitted: readonly string[]): Record<string, Record<string, string>> | undefined => {
        if (value === undefined) return {};
        if (!isObject(value)) return undefined;
        const result: Record<string, Record<string, string>> = {};
        for (const [name, props] of Object.entries(value)) {
            if (!(PRESET_STATES as readonly string[]).includes(name) || !isObject(props)) return undefined;
            const values = raw(props, omitted);
            if (!values) return undefined;
            result[name] = values;
        }
        return result;
    };
    const collect = (candidate: PresetCandidate) => {
        rememberTypographyOverrides(candidate.props);
        if (candidate.surface) rememberTypographyOverrides(candidate.surface.preset);
        if (candidate.broadcastAll) {
            if (candidate.broadcastOwner) broadcastOwners.add(candidate.broadcastOwner);
            for (const tier of candidate.tiers) for (const property of PRESET_PROPERTIES)
                broadcast.add(tier + '\u001f' + property);
        }
        if (candidate.surface) {
            demand('base', candidate.surface.preset, candidate.surface.nativeOnly);
            demand('explicit', candidate.props, candidate.surface.nativeOnly);
        } else for (const tier of candidate.tiers) demand(tier, candidate.props);
        collectAtoms(candidate.props);
        if (candidate.surface) {
            const preset = definedProps(visualProps(candidate.surface.preset));
            const instance = definedProps(candidate.props);
            collectAtoms(candidate.surface.preset);
            // Admission precedes inventory insertion: unknown source branches
            // must not create orphan whole-program CSS or namespace entries.
            const omitted = candidate.surface.nativeOnly;
            if (!candidate.surface.target || !raw(candidate.surface.preset, omitted) || !raw(instance, omitted) ||
                !rawStates(candidate.surface.preset.states, omitted) || !rawStates(instance.states, omitted)) {
                if (candidate.surface.target) deliverySources.push(candidate);
                return;
            }
            const defaults = isObject(candidate.surface.preset.states) ? candidate.surface.preset.states : {};
            const explicit = isObject(instance.states) ? instance.states : {};
            const states: Record<string, Record<string, unknown>> = {};
            for (const name of new Set([...Object.keys(defaults), ...Object.keys(explicit)])) {
                if (!(PRESET_STATES as readonly string[]).includes(name)) continue;
                states[name] = {
                    ...(isObject(defaults[name]) ? defaults[name] : {}),
                    ...(isObject(explicit[name]) ? definedProps(explicit[name]) : {}),
                };
            }
            try {
                const slots = presetSlots({ ...preset, ...instance }, instance, states, explicit, candidate.surface.nativeOnly ?? [], atoms);
                const signature = add(slots, 'surface', candidate.surface.target);
                if (signature) {
                    surfaces.push({ signature, candidate });
                    const signatures = surfaceOrigins.get(candidate.surface.owner) ?? new Set<string>();
                    signatures.add(signature);
                    surfaceOrigins.set(candidate.surface.owner, signatures);
                } else deliverySources.push(candidate);
            } catch { /* Unknown source values retain canonical runtime support. */ }
            return;
        }
        for (const tier of candidate.tiers) {
            try {
                const slots = presetTierSlots(tier, candidate.props);
                const states = isObject(candidate.props.states) ? candidate.props.states : {};
                const complete = [...slots];
                if (tier === 'base' || tier === 'explicit') for (const state of PRESET_STATES) {
                    if (!isObject(states[state])) continue;
                    const values = presetTierSlots(tier === 'explicit' ? 'explicit_' + state : state, states[state]);
                    complete.push(...values);
                    if (candidate.complete) add(values, 'role');
                }
                if (candidate.complete) {
                    add(complete, 'role');
                    add(slots, 'role');
                } else {
                    // Only genuine instance differences request independent vectors.
                    const properties = new Map<string, PresetSlot[]>();
                    for (const slot of complete) {
                        const key = `${slot.tier}:${slot.property}`;
                        const values = properties.get(key) ?? [];
                        values.push(slot);
                        properties.set(key, values);
                    }
                    for (const values of properties.values()) add(values);
                }
            } catch { /* The runtime validates unknown source shapes. */ }
        }
    };
    const render = (responsive: ResponsiveDefinition) => {
        const media = presetMedia(responsive);
        // A finite theme role can supply exact residuals independently of
        // its whole-tier program: fontWeight must not force five known
        // neighbouring fields into inline style.
        // Generate only O(roles × observed metric properties) complements.
        // Single-property vectors remain available for arbitrary combinations.
        for (const slots of typographyVectors) for (const property of typographyOverrides) {
            const members = slots.filter(slot => slot.property === property);
            if (!members.length) continue;
            const residual = slots.filter(slot => slot.property !== property);
            // Do not promote mixed-band whole/surface programs to generic
            // emission merely to save a class: their all-band declarations
            // historically expand with the complete block at fractional gaps.
            if (residual.every(slot => slot.band === 'a') || residual.every(slot => slot.band !== 'a')) add(residual);
            // A partial responsive override can turn a broadcast metric into
            // one or two surviving bands. Keep exact source-known values static.
            for (const member of members) {
                for (const band of member.band === 'a' ? PRESET_BANDS : [member.band])
                    add([{ ...member, band }]);
            }
        }
        const programs = new Map<string, CompiledProgram[]>();
        const declarations = new Map<string, Map<string, string[]>>();
        type Values = Map<string, string>;
        type Block = { ids: string[]; values: Values; order: number };
        const blocks = new Map<string, Map<string, Block>>();
        let blockOrdinal = 0;
        const fieldTokens = new Map<string, { id: string; programs: Set<string> }>();
        const ordered = [...candidates].sort(([a], [b]) => compare(a, b));
        const versionInput = { schema: 12, media, broadcast: [...broadcast].sort(compare), tiers: PRESET_TIERS, properties: PRESET_PROPERTIES,
            programs: ordered.map(([signature, item]) => [signature, item.whole, item.surface, item.targets && [...item.targets].sort()]) };
        const entries = ordered.map(([signature, item]) => ({
            anchor: item.keys[0]!,
            id: createHash('sha256').update(JSON.stringify([9, signature, item.whole, item.surface, item.targets && [...item.targets].sort()])).digest('base64url').slice(0, 8),
            rest: item.keys.slice(1),
            ...(item.whole ? { whole: item.whole } : {}),
            ...(item.surface ? { surface: true as const } : {}),
            ...(item.targets ? { targets: [...item.targets].sort() } : {}),
            ...(item.whole || item.surface ? { order: [] as number[] } : {}),
        }));
        const ids = new Map(ordered.map(([signature], index) => [signature, entries[index]!.id]));
        const entryIndex = new Map(entries.map((entry, index) => [entry.id, index]));
        if (entryIndex.size !== entries.length) throw new Error('Preset program ID collision');
        let slotCount = 0;
        for (const [index, [, item]] of ordered.entries()) {
            const program = entries[index]!;
            const bucket = programs.get(program.anchor) ?? [];
            bucket.push(program);
            programs.set(program.anchor, bucket);
            slotCount += item.slots.length;
            const targets: Target[] = item.targets ? [...item.targets].sort() : ['root', 'field'];
            if (item.whole || item.surface) {
                // Expand broadcast within each complete tier before grouping: a
                // mobile shorthand cannot override a later all-band longhand.
                const tiers = new Map<string, Map<PresetSlot['band'], Values>>();
                for (const slot of item.slots) {
                    const bands = tiers.get(slot.tier) ?? new Map<PresetSlot['band'], Values>();
                    for (const band of slot.band === 'a' ? PRESET_BANDS : [slot.band]) {
                        const values = bands.get(band) ?? new Map<string, string>();
                        values.set(slot.property, slot.value);
                        bands.set(band, values);
                    }
                    tiers.set(slot.tier, bands);
                }
                for (const [tier, bands] of tiers) {
                    const canonical = (values: Values | undefined) => JSON.stringify(PRESET_PROPERTIES.flatMap(property =>
                        values?.has(property) ? [[property, values.get(property)]] : []));
                    const same = canonical(bands.get('d')) === canonical(bands.get('m')) && canonical(bands.get('d')) === canonical(bands.get('t'));
                    const lanes = same ? [['a', bands.get('d')!] as const] : [...bands];
                    for (const target of targets) for (const [band, values] of lanes) {
                        const key = `${target}:${tier}:${band}`;
                        const groups = blocks.get(key) ?? new Map<string, Block>();
                        const signature = canonical(values);
                        const block = groups.get(signature) ?? { ids: [], values, order: blockOrdinal++ };
                        block.ids.push(program.id);
                        program.order!.push(presetProgramBlockLane(target, tier, band), block.order);
                        groups.set(signature, block);
                        blocks.set(key, groups);
                    }
                }
            } else {
                for (const slot of item.slots) {
                    const key = `${slot.band}:${slot.tier}:${slot.property}`;
                    const values = declarations.get(key) ?? new Map<string, string[]>();
                    const members = values.get(slot.value) ?? [];
                    members.push(program.id);
                    values.set(slot.value, members);
                    declarations.set(key, values);
                }
            }
            if (targets.includes('field')) for (const slot of item.slots) {
                if (!(PRESET_FIELD_PROPERTIES as readonly string[]).includes(slot.property) || !slot.value.includes('var(')) continue;
                const token = fieldTokens.get(slot.value) ?? {
                    id: createHash('sha256').update(slot.value).digest('hex').slice(0, 16), programs: new Set<string>(),
                };
                token.programs.add(program.id);
                fieldTokens.set(slot.value, token);
            }
        }
        const manifest = Object.fromEntries([...programs].sort(([a], [b]) => compare(a, b)).map(([key, values]) =>
            [key, values.sort((a, b) => b.rest.length - a.rest.length || compare(a.id, b.id))]));
        const rawAtoms: CompiledAtoms = Object.fromEntries(Object.entries(atoms).sort(([a], [b]) => compare(a, b)));
        const broadcastMap = Object.fromEntries([...broadcast].sort(compare).map(key => [key, true as const]));
        // Upper-bound selector occurrences directly from the emission plan.
        // No second CSS emission or scan of a megabyte-sized stylesheet.
        const occurrences = new Map<string, number>();
        const hit = (id: string, target: Target, count = 1) => {
            const name = compiledPresetClass(id, target);
            occurrences.set(name, (occurrences.get(name) ?? 0) + count);
        };
        if (deliverySources.length) {
            for (const [key, groups] of blocks) {
                const target: Target = key.startsWith('field:') ? 'field' : 'root';
                for (const block of groups.values()) for (const id of block.ids)
                    hit(id, target, target === 'field' ? 2 : 1);
            }
            for (const values of declarations.values()) for (const ids of values.values())
                for (const id of ids) for (const target of ['root', 'field'] as const) hit(id, target);
            for (const token of fieldTokens.values()) for (const id of token.programs) hit(id, 'field');
        }
        // Every selected canonical fallback marker is emitted exactly once.
        const memberOccurrences = (name: string, target: Target) =>
            occurrences.get(name) ?? (ownsPresetMarker(name, target) ? 1 : 0);
        const groups = new Map<string, { target: Target; members: string[]; owners: Set<string> }>();
        // Unknowns are never serialized as CSS. A probe predicts only the
        // old executor's token set; actual runtime must match that exact set.
        const samples = new Map<string, unknown>();
        const sample = (name: string): unknown => {
            if (samples.has(name)) return samples.get(name);
            const utility = resolveUtility(name === 'alignItems' ? 'align' : name === 'justifyContent' ? 'justify' : name);
            const probes = ['var(--du-shape-probe)', 173.271829, ...(utility?.domain ?? []),
                ...((name === 'variant' || name === 'font' || name === 'text') ? Object.keys(TYPOGRAPHY_FIELDS) : [])];
            for (const value of probes) {
                try {
                    if (presetTierSlots('explicit', { [name]: value }).length) {
                        samples.set(name, value);
                        return value;
                    }
                }
                catch { /* Invalid probe shape is not a candidate. */ }
            }
            samples.set(name, undefined);
            return undefined;
        };
        const materialize = (props: Record<string, unknown>, omitted: readonly string[]): Record<string, unknown> => {
            const result: Record<string, unknown> = {};
            for (const [name, value] of Object.entries(visualProps(props))) {
                if (omitted.includes(name)) continue;
                if (presetValueKey(name, value) !== undefined) result[name] = value;
                else {
                    const replacement = sample(name);
                    if (replacement === undefined) continue;
                    const substitute = (entry: unknown): unknown => Array.isArray(entry) ? entry.map(substitute) :
                        typeof entry === 'symbol' || isObject(entry) ? replacement : entry;
                    result[name] = substitute(value);
                }
            }
            if (isObject(props.states)) result.states = Object.fromEntries(Object.entries(props.states)
                .filter(([name, value]) => (PRESET_STATES as readonly string[]).includes(name) && isObject(value))
                .map(([name, value]) => [name, materialize(value as Record<string, unknown>, omitted)]));
            return result;
        };
        for (const candidate of deliverySources) {
            const surface = candidate.surface!;
            const omitted = surface.nativeOnly;
            const target = surface.target;
            try {
                const preset = materialize(surface.preset, omitted);
                const instance = materialize(candidate.props, omitted);
                const lower = isObject(preset.states) ? preset.states : {};
                const upper = isObject(instance.states) ? instance.states : {};
                const states: Record<string, Record<string, unknown>> = {};
                for (const name of PRESET_STATES) if (isObject(lower[name])) states[name] = {
                    ...lower[name] as Record<string, unknown>, ...(isObject(upper[name]) ? definedProps(upper[name] as Record<string, unknown>) : {}),
                };
                const slots = presetSlots({ ...visualProps(preset), ...definedProps(instance) }, definedProps(instance), states, upper, omitted, rawAtoms);
                const selected = selectPresetPrograms(slots, manifest, { Version_probe: 'probe' }, target, 'probe');
                const members = [...new Set([...selected.classes, ...selected.remaining.flatMap(slot => presetFallbackMarkers(slot, target, broadcastMap, true))])].sort(compare);
                if (members.length < 2 || members.some(name => memberOccurrences(name, target) === 0)) continue;
                const key = presetBundleKey(members, target);
                const group = groups.get(key) ?? { target, members, owners: new Set<string>() };
                group.owners.add(surface.owner);
                groups.set(key, group);
            } catch { /* An unknown source shape never weakens runtime admission. */ }
        }
        const bundles: Record<string, CompiledBundle> = Object.create(null);
        const aliases = new Map<string, string[]>();
        const bundleIds = new Set(entryIndex.keys());
        // This is an optional DOM optimization, not a coverage budget. Keep
        // added CSS+manifest within a conservative fixed source budget, and
        // prefer source-repeated shapes with the highest saving per byte.
        const limit = 16 * 1024;
        let bundleCost = 0;
        const ranked = [...groups].map(([key, group]) => {
            const cost = group.members.reduce((sum, member) => sum + memberOccurrences(member, group.target) * 30, 0) +
                Buffer.byteLength(key) * 2 + 160;
            const saving = group.members.join(' ').length - 12;
            return { key, group, cost, saving, score: saving * group.owners.size / cost };
        }).sort((a, b) => b.score - a.score || compare(a.key, b.key));
        for (const { key, group, cost } of ranked) {
            if (bundleCost + cost > limit) continue;
            const id = createHash('sha256').update(JSON.stringify(['delivery', 10, key])).digest('base64url').slice(0, 8);
            if (bundleIds.has(id)) throw new Error('Preset delivery ID collision');
            bundleIds.add(id);
            const bundle: CompiledBundle = { id, target: group.target, members: group.members };
            bundles[key] = bundle;
            bundleCost += cost;
            const alias = compiledPresetClass(id, group.target);
            for (const member of group.members) {
                const names = aliases.get(member) ?? [];
                names.push(alias);
                aliases.set(member, names);
            }
        }
        const blockOrder = entries.filter(program => program.order).map(program => [program.id, program.order]);
        const version = createHash('sha256').update(JSON.stringify({ ...versionInput, blockOrder, bundles })).digest('hex').slice(0, 12);
        const descriptors: CompiledSurface[] = [];
        const descriptorSignatures = new Set<string>();
        for (const source of surfaces) {
            const surface = source.candidate.surface!;
            if (!surface.target) continue;
            const preset = raw(surface.preset, surface.nativeOnly);
            const instance = raw(source.candidate.props, surface.nativeOnly);
            const presetStates = rawStates(surface.preset.states, surface.nativeOnly);
            const instanceStates = rawStates(source.candidate.props.states, surface.nativeOnly);
            const id = ids.get(source.signature);
            if (!preset || !instance || !presetStates || !instanceStates || !id) continue;
            const descriptor: CompiledSurface = { id, preset, instance, presetStates, instanceStates,
                target: surface.target, nativeOnly: surface.nativeOnly ?? [] };
            const signature = JSON.stringify(descriptor);
            if (descriptorSignatures.has(signature)) continue;
            descriptorSignatures.add(signature);
            descriptors.push(descriptor);
        }
        const frequencies = new Map<string, number>();
        const descriptorKeys = (descriptor: CompiledSurface) => [
            ...Object.values(descriptor.preset), ...Object.values(descriptor.instance),
            ...Object.values(descriptor.presetStates).flatMap(Object.values),
            ...Object.values(descriptor.instanceStates).flatMap(Object.values),
        ];
        for (const descriptor of descriptors) for (const key of new Set(descriptorKeys(descriptor)))
            frequencies.set(key, (frequencies.get(key) ?? 0) + 1);
        const indexed: Record<string, CompiledSurface[]> = Object.create(null);
        for (const descriptor of descriptors) {
            const keys = descriptorKeys(descriptor);
            if (!keys.length) continue;
            const anchor = keys.reduce((best, key) => frequencies.get(key)! < frequencies.get(best)! ? key : best);
            (indexed[anchor] ??= []).push(descriptor);
        }
        const slotKeys = [...new Set(ordered.flatMap(([, item]) => item.keys))].sort(compare);
        const slotIndex = new Map(slotKeys.map((key, index) => [key, index]));
        // Intern the raw keys once across atoms and prepared-surface maps.
        const rawKeys = Object.keys(rawAtoms);
        const rawKeyIndex = new Map(rawKeys.map((key, index) => [key, index]));
        const rawRef = (key: string) => {
            const index = rawKeyIndex.get(key);
            if (index === undefined) throw new Error('Missing prepared Preset atom');
            return 'k[' + index + ']!';
        };
        const atomValues: NonNullable<CompiledAtoms[string]>[] = [];
        const atomIndex = new Map<string, number>();
        const atomSource = Object.entries(rawAtoms).map(([key, values]) => {
            const signature = JSON.stringify(values);
            let index = atomIndex.get(signature);
            if (index === undefined) {
                index = atomValues.length;
                atomIndex.set(signature, index);
                atomValues.push(values!);
            }
            return '[' + rawRef(key) + ']:a[' + index + ']!';
        });
        const entrySource = entries.map(program => '{anchor:s[' + slotIndex.get(program.anchor) + ']!,id:' + JSON.stringify(program.id) +
            ',rest:[' + program.rest.map(member => 's[' + slotIndex.get(member) + ']!').join(',') + ']' +
            (program.whole ? ',whole:' + JSON.stringify(program.whole) : '') +
            (program.surface ? ',surface:true' : '') +
            (program.targets ? ',targets:' + JSON.stringify(program.targets) : '') +
            (program.order ? ',order:' + JSON.stringify(program.order) : '') + '}');
        const programSource = Object.entries(manifest).map(([key, values]) => '[s[' + slotIndex.get(key) + ']!]:[' +
            values.map(program => 'e[' + entryIndex.get(program.id) + ']!').join(',') + ']');
        // Bound each contextual literal: TypeScript must not construct a giant
        // union of all distinct visual surfaces (TS2590).
        const chunks = (values: readonly string[], emit: (part: string) => string) => {
            let code = '';
            for (let i = 0; i < values.length; i += 32) code += emit(values.slice(i, i + 32).join(','));
            return code;
        };
        // Surface descriptors frequently repeat the same authored preset,
        // instance and state maps. Share immutable maps rather than generating
        // duplicate escaped raw keys and duplicate objects at module startup.
        const propsSources: string[] = [], stateSources: string[] = [];
        const propsIndex = new Map<string, number>(), stateIndex = new Map<string, number>();
        const internProps = (props: CompiledSurface['preset']) => {
            const entries = Object.entries(props).sort(([a], [b]) => compare(a, b));
            const signature = JSON.stringify(entries);
            let index = propsIndex.get(signature);
            if (index === undefined) {
                index = propsSources.length;
                propsIndex.set(signature, index);
                propsSources.push('{' + entries.map(([name, key]) => JSON.stringify(name) + ':' + rawRef(key)).join(',') + '}');
            }
            return 'r[' + index + ']!';
        };
        const internStates = (states: CompiledSurface['presetStates']) => {
            const entries = Object.entries(states).sort(([a], [b]) => compare(a, b)).map(([name, props]) => [name, internProps(props)] as const);
            const signature = JSON.stringify(entries);
            let index = stateIndex.get(signature);
            if (index === undefined) {
                index = stateSources.length;
                stateIndex.set(signature, index);
                stateSources.push('{' + entries.map(([name, props]) => JSON.stringify(name) + ':' + props).join(',') + '}');
            }
            return 'q[' + index + ']!';
        };
        const surfaceSource = Object.entries(indexed).flatMap(([key, values]) =>
            values.map(value => '(f[' + rawRef(key) + '] ??= []).push({id:' + JSON.stringify(value.id) +
                ',preset:' + internProps(value.preset) + ',instance:' + internProps(value.instance) +
                ',presetStates:' + internStates(value.presetStates) + ',instanceStates:' + internStates(value.instanceStates) +
                ',target:' + JSON.stringify(value.target) + ',nativeOnly:' + JSON.stringify(value.nativeOnly) + '});\n')).join('');
        const ts = '// AUTO-GENERATED: tools/utilities. Do not edit.\n' +
            'import type { CompiledPrograms, CompiledAtoms, CompiledProgramEntry, CompiledSurface, CompiledBundle, CompiledBundles } from "./PresetPrograms";\n' +
            'export const compiledPresetVersion = ' + JSON.stringify(version) + ';\n' +
            'export const compiledPresetBroadcast: Readonly<Record<string, true | undefined>> = ' + JSON.stringify(broadcastMap) + ';\n' +
            'const b: Record<string, CompiledBundle> = Object.create(null);\n' +
            chunks(Object.entries(bundles).map(([key, value]) => JSON.stringify(key) + ':' + JSON.stringify(value)), part => 'Object.assign(b,{' + part + '});\n') +
            'const bById: Record<string, CompiledBundle> = Object.create(null);\n' +
            'for (const bundle of Object.values(b)) bById[bundle.id] = bundle;\n' +
            'export const compiledPresetBundles: CompiledBundles = b;\n' +
            'export const compiledPresetBundleEntries: CompiledBundles = bById;\n' +
            'const s: readonly string[] = ' + JSON.stringify(slotKeys) + ';\n' +
            'const k: readonly string[] = ' + JSON.stringify(rawKeys) + ';\n' +
            'const a: NonNullable<CompiledAtoms[string]>[] = [];\n' +
            chunks(atomValues.map(value => JSON.stringify(value)), part => 'a.push(' + part + ');\n') +
            'const e: CompiledProgramEntry[] = [];\n' +
            chunks(entrySource, part => 'e.push(' + part + ');\n') +
            'const eById: Record<string, CompiledProgramEntry> = Object.create(null);\n' +
            'for (const entry of e) eById[entry.id] = entry;\n' +
            'export const compiledPresetEntries: Readonly<Record<string, CompiledProgramEntry | undefined>> = eById;\n' +
            'const p: Record<string, CompiledProgramEntry[]> = Object.create(null);\n' +
            chunks(programSource, part => 'Object.assign(p,{' + part + '});\n') +
            'export const compiledPresetPrograms: CompiledPrograms = p;\n' +
            'const atoms: Record<string, NonNullable<CompiledAtoms[string]>> = Object.create(null);\n' +
            chunks(atomSource, part => 'Object.assign(atoms,{' + part + '});\n') +
            'export const compiledPresetAtoms: CompiledAtoms = atoms;\n' +
            'const r: CompiledSurface["preset"][] = [];\n' +
            chunks(propsSources, part => 'r.push(' + part + ');\n') +
            'const q: CompiledSurface["presetStates"][] = [];\n' +
            chunks(stateSources, part => 'q.push(' + part + ');\n') +
            'const f: Record<string, CompiledSurface[]> = Object.create(null);\n' + surfaceSource +
            'export const compiledPresetSurfaces: Readonly<Record<string, readonly CompiledSurface[] | undefined>> = f;\n';
        const emission = { version, media, broadcast, blocks, declarations, fieldTokens, aliases };
        const css = emitPresetStyles({ ...emission, partition: 'field-typography' });
        const canonicalCss = emitPresetStyles({ ...emission, partition: 'remaining' });
        const componentCss = emitPresetStyles({ ...emission, partition: 'remaining', mode: 'surface', fallback: false });
        const cssModule = emitPresetStylesProof({ version, stylesheet: 'dpu.g.css' });
        const componentCssModule = emitPresetStylesProof({ version, stylesheet: 'dpc.g.css' });
        return { ts, css, canonicalCss, componentCss, cssModule, componentCssModule, broadcast: broadcastMap, broadcastCount: broadcast.size,
            bundles: bundles as CompiledBundles, bundleCost, bundleBudget: limit,
            broadcastOwners: [...broadcastOwners].sort(compare), count: entries.length, slots: slotCount, manifest, atoms: rawAtoms, version, entries, surfaces: indexed,
            surfaceInventory: [...surfaceOrigins].map(([owner, signatures]) => ({ owner, programs: signatures.size })) };
    };
    for (const role of Object.keys(TYPOGRAPHY_FIELDS)) {
        // Keep the historical whole-role emission for mixed broadcast and
        // band-specific fields (including its behaviour in fractional gaps).
        // Exact per-property vectors and residuals cover partial admission.
        for (const name of ['variant', 'font', 'text'])
            collect({ tiers: ['base', 'explicit'], props: { [name]: role }, complete: true });
        for (const tier of ['base', 'explicit']) {
            const slots = presetTierSlots(tier, { variant: role });
            const members = new Map<string, PresetSlot[]>();
            for (const slot of slots) {
                const values = members.get(slot.property) ?? [];
                values.push(slot);
                members.set(slot.property, values);
            }
            for (const values of members.values()) add(values);
            if (slots.every(slot => slot.band === 'a') || slots.every(slot => slot.band !== 'a')) add(slots);
            typographyVectors.push(slots);
        }
    }
    return { collect, render };
}
