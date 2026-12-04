import { query as MEDIA_QUERY } from '../base/breakpoints';
import { PRESET_BANDS, PRESET_PROPERTIES, PRESET_TIERS } from './Preset.config';
import {
    emitOrderedDeclarations, emitPresetBlock, emitPresetRule, isPresetFieldProperty, PRESET_LAYER_ORDER,
    PRESET_FIELD_CHILD, presetClassSelector, presetFieldValue, presetPropertyPhases,
    presetStateSelector, presetTargetSelector, presetWithState, retainsPresetFieldTypography,
    type Band, type FieldToken, type Media, type OrderedDeclaration,
} from './PresetCss';
import { presetProgramBlockOrder, programSlots } from './PresetPrograms';
import type { PresetSurfacePlan } from './SurfacePlan';

type Values = Map<string, string>;
type Lane = Band | 'a';
const bands: readonly Lane[] = ['a', ...PRESET_BANDS];
const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0;
const defaultMedia: Media = { d: MEDIA_QUERY.desktop, m: MEDIA_QUERY.mobile, t: MEDIA_QUERY.tablet };

/** CSSOM identifier serialization, available during SSR without the CSS global. */
export function escapePresetCssIdentifier(value: string): string {
    let result = '';
    for (let index = 0; index < value.length; index++) {
        const code = value.charCodeAt(index);
        const char = value[index]!;
        if (code === 0) {
            result += '\uFFFD';
        } else if (code <= 31 || code === 127 ||
            (index === 0 && code >= 48 && code <= 57) ||
            (index === 1 && code >= 48 && code <= 57 && value[0] === '-')) {
            result += '\\' + code.toString(16) + ' ';
        } else if (index === 0 && char === '-' && value.length === 1) {
            result += '\\-';
        } else if (code >= 128 || char === '-' || char === '_' ||
            (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
            result += char;
        } else {
            result += '\\' + char;
        }
    }
    return result;
}

const canonical = (values: Values | undefined) => JSON.stringify(PRESET_PROPERTIES.flatMap(property =>
    values?.has(property) ? [[property, values.get(property)]] : []));

/** Emit one final selected plan. Flat selectors retain the existing cascade and
 * root/field specificity; no renderer registry or CSS nesting is involved. */
export function emitPresetSurface(plan: PresetSurfacePlan, rootClass: string, media: Media = defaultMedia): string {
    const root = presetClassSelector(escapePresetCssIdentifier(rootClass), 'global');
    const shape = presetClassSelector(escapePresetCssIdentifier(plan.className), 'global');
    const selectorFor = (tier: string) =>
        presetTargetSelector(plan.target, presetWithState(root, presetStateSelector(tier)), 'global') + shape;
    const blocks = new Map<string, Map<string, { values: Values; order?: number }>>();
    const declarations = new Map<string, Set<string>>();
    const tokenValues = new Set<string>();
    // The compiler iterates signatures, not admission priority or content IDs.
    const programs = plan.programs.map(program => ({ program, slots: programSlots(program.anchor, program) }))
        .sort((left, right) => compare(JSON.stringify([left.program.anchor, ...left.program.rest]),
            JSON.stringify([right.program.anchor, ...right.program.rest])));

    for (const { program, slots } of programs) {
        if (plan.target === 'field') for (const slot of slots) {
            if (isPresetFieldProperty(slot.property) && !retainsPresetFieldTypography(plan.target, slot.property) &&
                slot.value.includes('var(')) tokenValues.add(slot.value);
        }
        if (program.whole || program.surface) {
            const tiers = new Map<string, Map<Band, Values>>();
            for (const slot of slots) {
                const lanes = tiers.get(slot.tier) ?? new Map<Band, Values>();
                for (const band of slot.band === 'a' ? PRESET_BANDS : [slot.band]) {
                    const values = lanes.get(band) ?? new Map<string, string>();
                    values.set(slot.property, slot.value);
                    lanes.set(band, values);
                }
                tiers.set(slot.tier, lanes);
            }
            for (const [tier, lanes] of tiers) {
                const same = canonical(lanes.get('d')) === canonical(lanes.get('m')) &&
                    canonical(lanes.get('d')) === canonical(lanes.get('t'));
                const complete: readonly (readonly [Lane, Values])[] = same
                    ? [['a', lanes.get('d')!]] : [...lanes];
                for (const [band, values] of complete) {
                    const key = tier + ':' + band;
                    const groups = blocks.get(key) ?? new Map<string, { values: Values; order?: number }>();
                    const signature = canonical(values);
                    groups.set(signature, { values, order: presetProgramBlockOrder(program, plan.target, tier, band) ?? groups.get(signature)?.order });
                    blocks.set(key, groups);
                }
            }
        } else {
            for (const slot of slots) {
                const key = slot.band + ':' + slot.tier + ':' + slot.property;
                const values = declarations.get(key) ?? new Set<string>();
                values.add(slot.value);
                declarations.set(key, values);
            }
        }
    }

    const fieldTokens = new Map<string, FieldToken>();
    for (const [index, value] of [...tokenValues].sort(compare).entries()) {
        // The exact shape namespace avoids collisions with other resources and
        // legacy SHA-based tokens; values are evaluated on this field root.
        fieldTokens.set(value, { id: 'surface-' + escapePresetCssIdentifier(plan.className) + '-' + index.toString(36), programs: new Set() });
    }
    const output = [PRESET_LAYER_ORDER, '@layer ui.utilities {\n'];
    if (fieldTokens.size) {
        const body = [...fieldTokens].map(([value, token]) => '--ui-field-token-' + token.id + ':' + value + ';').join('');
        output.push(emitPresetRule(selectorFor('base'), body));
    }
    const fallback = new Map<string, Set<string>>();
    for (const slot of plan.fallback) {
        const key = slot.band + ':' + slot.tier + ':' + slot.property;
        const markers = fallback.get(key) ?? new Set<string>();
        markers.add(slot.marker);
        fallback.set(key, markers);
    }
    const emitBand = (band: Lane, content: string) => {
        if (!content) return;
        output.push(band === 'a' ? content : '@media ' + media[band] + '{\n' + content + '}\n');
    };
    const phases = presetPropertyPhases();
    for (const tier of PRESET_TIERS) {
        const selector = selectorFor(tier);
        for (const band of bands) {
            const content = [...blocks.get(tier + ':' + band)?.values() ?? []]
                // Static groups are ordered by their first global member,
                // which need not belong to this selected subset.
                .sort((left, right) => (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER))
                .map(({ values }) => {
                    // Filter the final body only: a mixed whole tier must not
                    // acquire all-band declarations after removing typography.
                    const delivered = new Map([...values].filter(([property]) => !retainsPresetFieldTypography(plan.target, property)));
                    return emitPresetBlock(selector, plan.target, delivered, fieldTokens);
                }).join('');
            emitBand(band, content);
        }
        // Keep phase boundaries even though all selected tokens now share one
        // selector. A later shorthand must stay ahead of dependent longhands.
        for (const phase of phases) for (const band of bands) {
            const rows: OrderedDeclaration[] = [];
            for (const property of phase) {
                if (retainsPresetFieldTypography(plan.target, property)) continue;
                const key = band + ':' + tier + ':' + property;
                const destination = selector + (plan.target === 'field' && isPresetFieldProperty(property) ? PRESET_FIELD_CHILD : '');
                for (const value of [...declarations.get(key) ?? []].sort(compare)) {
                    rows.push({ selector: destination, property, value: plan.target === 'field'
                        ? presetFieldValue(property, value, fieldTokens) : value });
                }
                for (const marker of [...fallback.get(key) ?? []].sort(compare)) {
                    rows.push({ selector: destination, property, value: 'var(--' + marker + ')' });
                }
            }
            emitBand(band, emitOrderedDeclarations(rows));
        }
    }
    output.push('}\n');
    return output.join('');
}
