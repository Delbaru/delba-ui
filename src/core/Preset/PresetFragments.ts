import type { PresetSlot } from './PresetPlan';

export type CompiledFragment = Readonly<{ id: string; rest: readonly string[] }>;
export type CompiledFragments = Readonly<Record<string, readonly CompiledFragment[] | undefined>>;

/** Content equality, not a hash or object identity, is the admission proof. */
export const presetSlotKey = (slot: PresetSlot): string =>
    `${slot.band}\u001f${slot.tier}\u001f${slot.property}\u001f${slot.value}`;

export function compiledPresetClass(id: string, target: 'root' | 'field'): string {
    return (target === 'field' ? 'CompiledF_' : 'CompiledR_') + id;
}

/** Deterministic, disjoint fragments. Missing generated classes, changed HMR
 * values, and truly dynamic props keep the existing variable-backed fallback.
 * No stylesheet insertion, global request state, or runtime CSS registry. */
export function selectPresetFragments(slots: readonly PresetSlot[], fragments: CompiledFragments,
    styles: Readonly<Record<string, string>>, target: 'root' | 'field') {
    if (!slots.length) return { classes: [], remaining: [] };
    const anchors: string[] = [];
    const keyed = slots.map(slot => {
        const key = presetSlotKey(slot);
        if (fragments[key]?.length) anchors.push(key);
        return [key, slot] as const;
    });
    if (!anchors.length) return { classes: [], remaining: slots };
    const remaining = new Map(keyed);
    const classes: string[] = [];
    // Every fragment is indexed by its lexicographically first exact slot.
    // Largest reusable groups precede singleton candidates in each bucket.
    for (const key of anchors.sort()) {
        if (!remaining.has(key)) continue;
        for (const fragment of fragments[key] ?? []) {
            const className = styles[compiledPresetClass(fragment.id, target)];
            if (!className || !fragment.rest.every(member => remaining.has(member))) continue;
            classes.push(className);
            remaining.delete(key);
            for (const member of fragment.rest) remaining.delete(member);
            break;
        }
    }
    return { classes, remaining: [...remaining.values()] };
}
