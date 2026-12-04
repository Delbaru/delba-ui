import { PRESET_PROPERTIES } from '../../../src/core/Preset/Preset.config';
import { compiledPresetBundleEntries } from '#frontend-generated/Preset/Preset.generated';
import { compiledPresetId } from '../../../src/core/Preset/PresetPrograms';

/** Candidate-only probe. Compare actual CSS with each admitted alias expanded
 * to precisely its original classes, preserving all inline values. Run after
 * hydration and layout stabilization at each selected viewport/state. */
export function verifyPresetDeliveryAliases(root: ParentNode = document) {
    const view = (root instanceof Document ? root : root.ownerDocument)?.defaultView;
    if (!view) throw new Error('The probe needs a live document');
    const changes: { node: Element; original: string; expanded: string[] }[] = [];
    const elements = [...root.querySelectorAll('*')];
    const affected = new Set<Element>();
    for (const node of elements) {
        const original = node.getAttribute('class');
        if (!original) continue;
        let changed = false;
        const expanded = [...node.classList].flatMap(name => {
            for (const target of ['root', 'field'] as const) {
                const id = compiledPresetId(name, target);
                const bundle = id === undefined ? undefined : compiledPresetBundleEntries[id];
                if (bundle?.target !== target) continue;
                changed = true;
                return [...bundle.members];
            }
            return [name];
        });
        if (!changed) continue;
        changes.push({ node, original, expanded });
        affected.add(node);
        for (const child of node.querySelectorAll('*')) affected.add(child);
    }
    if (!changes.length) throw new Error('No delivery aliases exercised; mount mixed fixture or inspect real Tasks/Projects');
    const snapshot = () => [...affected].map(node => {
        const computed = view.getComputedStyle(node);
        return PRESET_PROPERTIES.map(property => computed.getPropertyValue(property));
    });
    const before = snapshot();
    let after: string[][];
    try {
        for (const { node, expanded } of changes) node.setAttribute('class', [...new Set(expanded)].join(' '));
        after = snapshot();
    } finally {
        for (const { node, original } of changes) node.setAttribute('class', original);
    }
    const differences: { node: number; property: string; alias: string; expanded: string }[] = [];
    for (const [index, properties] of before.entries()) for (const [column, alias] of properties.entries()) {
        const expanded = after[index]![column]!;
        if (alias !== expanded) differences.push({ node: index, property: PRESET_PROPERTIES[column]!, alias, expanded });
    }
    if (differences.length) throw new Error(JSON.stringify({ differenceCount: differences.length, differences: differences.slice(0, 40) }));
    return { aliasNodes: changes.length, affectedNodes: affected.size, comparisons: affected.size * PRESET_PROPERTIES.length, differences: 0 };
}
