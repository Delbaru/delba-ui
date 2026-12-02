import { PRESET_BANDS, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { compiledPresetClass, presetMarkerName, presetRootClass, PRESET_FALLBACK_SCHEMA } from '../../src/core/Preset/PresetPrograms';
import {
    emitOrderedDeclarations, emitPresetBlock, emitPresetRule, isPresetFieldProperty,
    PRESET_FIELD_CHILD, PRESET_LAYER_ORDER, presetDeliverySelector, presetFieldValue,
    presetPropertyPhases, presetStateSelector, presetTargetSelector, presetWithState, retainsPresetFieldTypography,
    type Band, type FieldToken, type Media, type OrderedDeclaration, type Target,
} from '../../src/core/Preset/PresetCss';
export { emitOrderedDeclarations, presetMedia, presetPropertyPhases, PRESET_CASCADE_EDGES } from '../../src/core/Preset/PresetCss';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
type Block = { ids: string[]; values: Map<string, string> };
type Emission = {
    version: string;
    media: Media;
    broadcast: ReadonlySet<string>;
    blocks: Map<string, Map<string, Block>>;
    declarations: Map<string, Map<string, string[]>>;
    fieldTokens: Map<string, FieldToken>;
    aliases?: ReadonlyMap<string, readonly string[]>;
    /** Surface delivery retains only field typography lanes at the original
     * static source position; false omits every canonical lane. */
    fallback?: boolean | 'field-typography';
    /** Complete block compression precedes this disjoint physical partition. */
    partition?: 'field-typography' | 'remaining';
    mode?: 'canonical' | 'surface';
};

/** One native nested selector per tier factors the state predicate out of
 * every leaf. The parent is a single compound with zero-specificity state
 * test, so & has exactly the former root specificity (no :is-list inflation).
 * This is plain global CSS; the importing proof module owns only its exports. */
export function emitPresetStyles({ version, media, broadcast, blocks, declarations, fieldTokens, aliases,
    fallback = true, partition, mode = fallback === 'field-typography' ? 'surface' : 'canonical' }: Emission): string {
    const program = (ids: readonly string[], target: Target, anchor = '&') =>
        presetTargetSelector(target, anchor, 'global') + presetDeliverySelector(ids.map(id => compiledPresetClass(id, target)), aliases, 'global');
    const root = partition === 'field-typography'
        ? ':is(.' + presetRootClass(version, 'canonical') + ',.' + presetRootClass(version, 'surface') + ')'
        : '.' + presetRootClass(version, mode);
    const includes = (target: Target, property: string) => partition === 'field-typography'
        ? retainsPresetFieldTypography(target, property)
        : partition === 'remaining' ? !retainsPresetFieldTypography(target, property) : true;
    // A value can be shared by typography and another field property. Its one
    // transport owner retains every original program/alias alternative, so an
    // unrelated padding program can consume the same token without a font.
    const typographyTokens = new Set<string>();
    for (const [key, groups] of blocks) if (key.startsWith('field:'))
        for (const block of groups.values()) for (const [property, value] of block.values)
            if (retainsPresetFieldTypography('field', property)) typographyTokens.add(value);
    for (const [key, values] of declarations)
        if (retainsPresetFieldTypography('field', key.slice(key.lastIndexOf(':') + 1)))
            for (const value of values.keys()) typographyTokens.add(value);
    const output = [
        '/* AUTO-GENERATED: tools/utilities. Do not edit. */\n',
        PRESET_LAYER_ORDER,
        '@layer ui.utilities {\n',
    ];
    const fieldValue = (property: string, value: string) => presetFieldValue(property, value, fieldTokens);
    for (const [value, token] of [...fieldTokens].sort(([a], [b]) => compare(a, b))) {
        if (partition && typographyTokens.has(value) !== (partition === 'field-typography')) continue;
        if (token.programs.size) output.push(emitPresetRule(program([...token.programs], 'field', root), '--ui-field-token-' + token.id + ':' + value + ';'));
    }
    const bands = ['a', ...PRESET_BANDS] as const;
    const phases = presetPropertyPhases();
    for (const tier of PRESET_TIERS) {
        output.push(presetWithState(root, presetStateSelector(tier)) + '{\n');
        const emitBand = (band: Band | 'a', content: string) => {
            if (!content) return;
            if (band === 'a') output.push(content);
            else output.push('@media ' + media[band] + '{\n', content, '}\n');
        };
        // Keep the former tier / whole-program / property / band precedence.
        for (const band of bands) {
            let content = '';
            for (const target of ['root', 'field'] as const) {
                for (const block of blocks.get(target + ':' + tier + ':' + band)?.values() ?? []) {
                    const selector = program(block.ids, target);
                    const values = partition ? new Map([...block.values].filter(([property]) => includes(target, property))) : block.values;
                    content += emitPresetBlock(selector, target, values, fieldTokens);
                }
            }
            emitBand(band, content);
        }
        // Complete roles/surfaces remain ahead of property programs. Within
        // each dependency phase the properties are independent, so each band
        // needs one wrapper instead of one wrapper per property. Conflicting
        // shorthands and longhands keep their original order across ALL bands.
        for (const phase of phases) for (const band of bands) {
            const rows: OrderedDeclaration[] = [];
            for (const property of phase) {
                const values = declarations.get(band + ':' + tier + ':' + property);
                for (const [value, ids] of [...(values ?? [])].sort(([a], [b]) => compare(a, b))) {
                    const primary = program(ids, 'root');
                    const field = program(ids, 'field');
                    if (isPresetFieldProperty(property)) {
                        if (includes('root', property)) rows.push({ selector: primary, property, value });
                        if (includes('field', property)) rows.push({ selector: field + PRESET_FIELD_CHILD, property, value: fieldValue(property, value) });
                    } else {
                        const selectors = [includes('root', property) ? primary : '', includes('field', property) ? field : ''].filter(Boolean);
                        if (selectors.length) rows.push({ selector: selectors.join(','), property, value });
                    }
                }
                if (band !== 'a' || broadcast.has(tier + '\u001f' + property)) {
                    for (const target of ['root', 'field'] as const) {
                        if (!includes(target, property)) continue;
                        if (fallback !== true && (fallback !== 'field-typography' || !retainsPresetFieldTypography(target, property))) continue;
                        const marker = presetMarkerName(band, tier, property, target);
                        const selector = presetTargetSelector(target, '&', 'global') + presetDeliverySelector([marker], aliases, 'global') +
                            (target === 'field' && isPresetFieldProperty(property) ? PRESET_FIELD_CHILD : '');
                        rows.push({ selector, property, value: 'var(--' + marker + ')' });
                    }
                }
            }
            emitBand(band, emitOrderedDeclarations(rows));
        }
        output.push('}\n');
    }
    output.push('}\n');
    return output.join('');
}

/** Keep the public CSS Module import and its capability/version exports while
 * linking its deterministic global rules through a real CSS dependency. */
export function emitPresetStylesProof({ version, stylesheet }: {
    version: string;
    stylesheet: 'dpu.g.css' | 'dpc.g.css';
}): string {
    return "@import './du.g.css';\n@import './" + stylesheet + "';\n" +
        '.ui_Preset{--ui-preset-anchor-proof:1;}\n' +
        '.' + PRESET_FALLBACK_SCHEMA + '{--ui-preset-fallback-schema:3;}\n' +
        '.Version_' + version + '{--ui-preset-version:1;}\n';
}
