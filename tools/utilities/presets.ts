import { createHash } from 'node:crypto';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_FIELD_PROPERTIES } from '../../src/core/Preset/Preset.config';
import { presetTierSlots, type PresetSlot } from '../../src/core/Preset/PresetPlan';
import { presetSlotKey, type CompiledFragment } from '../../src/core/Preset/PresetFragments';
import type { PresetCandidate } from './extract';

/** Keep the generated table finite. Uncompiled slots are still supported,
 * rather than multiplying every value by every band, state and surface.
 * Count slots (not candidate objects) to bound both CSS and manifest growth. */
// Bound stylesheet growth as well as manifest size: a compiled slot is emitted
// on root/field and up to three bands. Dynamic fallback remains authoritative.
const SLOT_BUDGET = 64;
const CANDIDATE_BUDGET = 12000;
const MAX_BUCKET = 12;
function safeValue(value: string): boolean {
    if (value.length > 256 || value.trim() !== value ||
        !/^[a-zA-Z0-9_#.,%() +*/-]+$/.test(value) || /[\r\n]|\/\*|\*\/|\/\/|#\{|url\(|--preset-/i.test(value) ||
        /^(inherit|initial|unset|revert|revert-layer)$/i.test(value)) return false;
    let depth = 0;
    for (const char of value) {
        if (char === '(') depth++;
        else if (char === ')' && --depth < 0) return false;
    }
    return depth === 0;
}
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const family = (property: string) =>
    /^(font(?:-|$)|line-height$|letter-spacing$|text-transform$)/.test(property) ? 'type'
        : /^border(?:-|$)/.test(property) ? 'border'
        : /^(?:min-|max-)?(?:width|height)$/.test(property) ? 'size'
        : /^(?:padding|margin|gap|row-gap|column-gap)(?:-|$)/.test(property) ? 'space'
        : /^(?:background|color|cursor|opacity)$/.test(property) ? 'paint' : 'layout';
type Candidate = { keys: string[]; slots: PresetSlot[]; uses: number };

export function createPresetCompiler() {
    const candidates = new Map<string, Candidate>();
    const collect = (candidate: PresetCandidate) => {
        for (const tier of candidate.tiers) {
            let slots: PresetSlot[];
            try { slots = presetTierSlots(tier, candidate.props).filter(slot => safeValue(slot.value)); }
            catch { continue; } // Not a statically admissible prop group; runtime remains authoritative.
            const add = (members: readonly PresetSlot[]) => {
                if (!members.length || members.length > 96) return;
                const sorted = [...members].sort((a, b) => compare(presetSlotKey(a), presetSlotKey(b)));
                const keys = sorted.map(presetSlotKey);
                const signature = JSON.stringify(keys);
                const current = candidates.get(signature);
                if (current) current.uses++;
                else if (candidates.size < CANDIDATE_BUDGET) candidates.set(signature, { keys, slots: sorted, uses: 1 });
            };
            add(slots);
            // Small coherent groups survive partial explicit overrides of a named
            // preset. Single property vectors cover ordinary literal props.
            const families = new Map<string, PresetSlot[]>();
            const properties = new Map<string, PresetSlot[]>();
            for (const slot of slots) {
                const group = family(slot.property);
                const related = families.get(group) ?? [];
                related.push(slot); families.set(group, related);
                const vector = properties.get(slot.property) ?? [];
                vector.push(slot); properties.set(slot.property, vector);
            }
            for (const group of families.values()) add(group);
            for (const vector of properties.values()) add(vector);
        }
    };
    const render = () => {
        const fragments = new Map<string, CompiledFragment[]>();
        const markers = new Map<string, string[]>();
        const variables = new Map<string, Map<string, string>>();
        const identities = new Map<string, string>();
        let count = 0, slots = 0;
        // Favor commonly used small fragments, then larger complete candidates.
        // Sorting by exact content makes generation independent of object identity.
        const ordered = [...candidates.entries()].sort(([a, x], [b, y]) =>
            y.uses - x.uses || y.slots.length - x.slots.length || compare(a, b));
        for (const [signature, candidate] of ordered) {
            const anchor = candidate.keys[0];
            const bucket = fragments.get(anchor) ?? [];
            if (bucket.length >= MAX_BUCKET || slots + candidate.slots.length > SLOT_BUDGET) continue;
            const id = createHash('sha256').update(signature).digest('hex').slice(0, 16);
            if (identities.has(id) && identities.get(id) !== signature) throw new Error('Preset fragment class collision');
            identities.set(id, signature);
            bucket.push({ id, rest: candidate.keys.slice(1) });
            fragments.set(anchor, bucket);
            count++; slots += candidate.slots.length;
            const values = new Map<string, string>();
            for (const slot of candidate.slots) {
                for (const band of slot.band === 'a' ? PRESET_BANDS : [slot.band]) {
                    const key = [band, slot.tier, slot.property].join(':');
                    const ids = markers.get(key) ?? [];
                    ids.push(id); markers.set(key, ids);
                    values.set([band, slot.tier, slot.property].join('-'), slot.value);
                }
            }
            variables.set(id, values);
        }
        const manifest = Object.fromEntries([...fragments].sort(([a], [b]) => compare(a, b)).map(([key, entries]) =>
            [key, entries.sort((a, b) => b.rest.length - a.rest.length || compare(a.id, b.id))]));
        const ts = '// AUTO-GENERATED: tools/utilities. Do not edit.\n' +
            'import type { CompiledFragments } from "./PresetFragments";\n' +
            'export const compiledPresetFragments: CompiledFragments = ' + JSON.stringify(manifest) + ';\n';
        // Values were admitted by safeValue; never interpolate arbitrary JS/CSS
        // source. String quoting also prevents Sass numeric/unit coercion.
        const quote = (value: string) => JSON.stringify(value);
        const list = (values: readonly string[]) => '(' + values.map(quote).join(',') + ',)';
        const scss = '// AUTO-GENERATED: tools/utilities. Do not edit.\n' +
            '$properties: ' + list(PRESET_PROPERTIES) + ';\n' +
            '$field-properties: ' + list(PRESET_FIELD_PROPERTIES) + ';\n' +
            '$markers: (' + [...markers].sort(([a], [b]) => compare(a, b)).map(([key, ids]) =>
                quote(key) + ':' + list(ids.sort(compare))).join(',') + ');\n' +
            '$variables: (' + [...variables].sort(([a], [b]) => compare(a, b)).map(([id, values]) =>
                quote(id) + ':(' + [...values].sort(([a], [b]) => compare(a, b)).map(([key, value]) =>
                    quote(key) + ':' + quote(value)).join(',') + ')').join(',') + ');\n';
        return { ts, scss, count, slots, manifest };
    };
    return { collect, render };
}
