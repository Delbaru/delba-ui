import { createHash } from 'node:crypto';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_FIELD_PROPERTIES, PRESET_STATES, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { definedProps, isObject, visualProps, presetSlots, presetTierSlots, type PresetSlot } from '../../src/core/Preset/PresetPlan';
import { presetSlotKey, presetValueKey, type CompiledProgram, type CompiledAtoms, type CompiledSurface } from '../../src/core/Preset/PresetPrograms';
import type { PresetCandidate } from './extract';
import { TYPOGRAPHY_FIELDS } from '../../src/core/base/typography';
import { resolveUtility } from '../../src/core/utilities/registry';
import { emitPresetStyles, presetMedia } from './preset-css';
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
    const surfaceOrigins = new Map<string, Set<string>>();
    const broadcast = new Set<string>();
    const broadcastOwners = new Set<string>();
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
                !rawStates(candidate.surface.preset.states, omitted) || !rawStates(instance.states, omitted)) return;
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
                }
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
        const programs = new Map<string, CompiledProgram[]>();
        const declarations = new Map<string, Map<string, string[]>>();
        type Values = Map<string, string>;
        type Block = { ids: string[]; values: Values };
        const blocks = new Map<string, Map<string, Block>>();
        const fieldTokens = new Map<string, { id: string; programs: Set<string> }>();
        const ordered = [...candidates].sort(([a], [b]) => compare(a, b));
        const version = createHash('sha256').update(JSON.stringify({ schema: 8, media, broadcast: [...broadcast].sort(compare), tiers: PRESET_TIERS, properties: PRESET_PROPERTIES,
            programs: ordered.map(([signature, item]) => [signature, item.whole, item.surface, item.targets && [...item.targets].sort()]) })).digest('hex').slice(0, 12);
        const entries = ordered.map(([signature, item]) => ({
            anchor: item.keys[0]!,
            id: createHash('sha256').update(JSON.stringify([7, signature, item.whole, item.surface, item.targets && [...item.targets].sort()])).digest('hex').slice(0, 12),
            rest: item.keys.slice(1),
            ...(item.whole ? { whole: item.whole } : {}),
            ...(item.surface ? { surface: true as const } : {}),
            ...(item.targets ? { targets: [...item.targets].sort() } : {}),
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
                const tiers = new Map<string, Map<string, Values>>();
                for (const slot of item.slots) {
                    const bands = tiers.get(slot.tier) ?? new Map<string, Values>();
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
                        const block = groups.get(signature) ?? { ids: [], values };
                        block.ids.push(program.id);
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
            return JSON.stringify(key) + ':a[' + index + ']!';
        });
        const entrySource = entries.map(program => '{anchor:s[' + slotIndex.get(program.anchor) + ']!,id:' + JSON.stringify(program.id) +
            ',rest:[' + program.rest.map(member => 's[' + slotIndex.get(member) + ']!').join(',') + ']' +
            (program.whole ? ',whole:' + JSON.stringify(program.whole) : '') +
            (program.surface ? ',surface:true' : '') +
            (program.targets ? ',targets:' + JSON.stringify(program.targets) : '') + '}');
        const programSource = Object.entries(manifest).map(([key, values]) => '[s[' + slotIndex.get(key) + ']!]:[' +
            values.map(program => 'e[' + entryIndex.get(program.id) + ']!').join(',') + ']');
        // Bound each contextual literal: TypeScript must not construct a giant
        // union of all distinct visual surfaces (TS2590).
        const chunks = (values: readonly string[], emit: (part: string) => string) => {
            let code = '';
            for (let i = 0; i < values.length; i += 32) code += emit(values.slice(i, i + 32).join(','));
            return code;
        };
        const surfaceSource = Object.entries(indexed).flatMap(([key, values]) =>
            values.map(value => '(f[' + JSON.stringify(key) + '] ??= []).push(' + JSON.stringify(value) + ');\n')).join('');
        const ts = '// AUTO-GENERATED: tools/utilities. Do not edit.\n' +
            'import type { CompiledPrograms, CompiledAtoms, CompiledProgramEntry, CompiledSurface } from "./PresetPrograms";\n' +
            'export const compiledPresetVersion = ' + JSON.stringify(version) + ';\n' +
            'export const compiledPresetBroadcast: Readonly<Record<string, true | undefined>> = ' + JSON.stringify(Object.fromEntries([...broadcast].sort(compare).map(key => [key, true]))) + ';\n' +
            'const s: readonly string[] = ' + JSON.stringify(slotKeys) + ';\n' +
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
            'const f: Record<string, CompiledSurface[]> = Object.create(null);\n' + surfaceSource +
            'export const compiledPresetSurfaces: Readonly<Record<string, readonly CompiledSurface[] | undefined>> = f;\n';
        const css = emitPresetStyles({ version, media, broadcast, blocks, declarations, fieldTokens });
        return { ts, css, broadcast: Object.fromEntries([...broadcast].sort(compare).map(key => [key, true])), broadcastCount: broadcast.size,
            broadcastOwners: [...broadcastOwners].sort(compare), count: entries.length, slots: slotCount, manifest, atoms: rawAtoms, version, entries, surfaces: indexed,
            surfaceInventory: [...surfaceOrigins].map(([owner, signatures]) => ({ owner, programs: signatures.size })) };
    };
    for (const role of Object.keys(TYPOGRAPHY_FIELDS)) for (const name of ['variant', 'font', 'text'])
        collect({ tiers: ['base', 'explicit'], props: { [name]: role }, complete: true });
    return { collect, render };
}
