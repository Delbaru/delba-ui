import { PRESET_BANDS, PRESET_FIELD_PROPERTIES, PRESET_PROPERTIES, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { compiledPresetClass, presetMarkerName } from '../../src/core/Preset/PresetPrograms';

type Target = 'root' | 'field';
type Block = { ids: string[]; values: Map<string, string> };
type FieldToken = { id: string; programs: Set<string> };
type Emission = {
    version: string;
    broadcast: ReadonlySet<string>;
    blocks: Map<string, Map<string, Block>>;
    declarations: Map<string, Map<string, string[]>>;
    fieldTokens: Map<string, FieldToken>;
};

// The selector contract formerly lived in the nested Sass loops. Keep
// its exact specificity, state ordering and field-root computation here.
const states: Readonly<Record<string, string>> = {
    "base": "",
    "hover": ":is(:hover, [state~=\"hover\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focus": ":is(:focus-within, [state~=\"focus\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focusWithin": ":is(:focus-within, [state~=\"focusWithin\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focusVisible": ":is(:focus-visible, [state~=\"focusVisible\"], :has(:focus-visible)):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "active": ":is([state~=\"active\"], [aria-current]:not([aria-current=\"false\"]), :has(> [data-ui-preset-field][state~=\"active\"])):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"])))",
    "pressed": ":is(:active, [state~=\"pressed\"], [aria-pressed=\"true\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"])))",
    "checked": ":is(:checked, [state~=\"checked\"], [aria-checked=\"true\"], label:has(input:checked))",
    "open": ":is([open], [state~=\"open\"], [aria-expanded=\"true\"])",
    "selected": ":is([state~=\"selected\"], [aria-selected=\"true\"], :where([state~=\"selected\"], [aria-selected=\"true\"]) *)",
    "error": ":is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"]))",
    "disabled": ":is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))"
};
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const fieldProperties = new Set<string>(PRESET_FIELD_PROPERTIES);
const root = (target: Target) => target === 'field' ? '.ui_Preset:global(.ui_Field)' : '.ui_Preset';
const globalClass = (name: string) => ':global(.' + name + ')';
const program = (ids: readonly string[], target: Target) => {
    const classes = [...ids].sort(compare).map(id => globalClass(compiledPresetClass(id, target)));
    return root(target) + (classes.length === 1 ? classes[0] : ':is(' + classes.join(',') + ')');
};
const stateSelector = (tier: string) => states[tier.replace(/^explicit_/, '')] ?? '';
const withState = (selector: string, state: string) => state ? selector + ':where(' + state + ')' : selector;
// The compiler admitted only safe CSS literals. Interpolation prevents Sass
// from reinterpreting their units/functions (formerly string.unquote).
const literal = (value: string) => '#{' + JSON.stringify(value) + '}';
const rule = (selector: string, body: string) => body ? selector + '{' + body + '}\n' : '';
const fieldChild = ' > :where([data-ui-preset-field])';

/** Emit ordered rules once in the existing generator; Sass only substitutes
 * the three host-owned media queries. Every selector has a real local anchor,
 * including field tokens. Global program IDs need no CSS Module exports. */
export function emitPresetStyles({ version, broadcast, blocks, declarations, fieldTokens }: Emission): string {
    const output = [
        '// AUTO-GENERATED: tools/utilities. Do not edit.\n',
        "@use 'sass:map';\n$breakpoints: () !default;\n",
        '$version: ' + JSON.stringify(version) + ';\n',
        '@layer ui.utilities {\n',
    ];
    const fieldValue = (property: string, value: string) => {
        const token = fieldProperties.has(property) && fieldTokens.get(value);
        return token ? 'var(--ui-field-token-' + token.id + ')' : literal(value);
    };
    for (const [value, token] of [...fieldTokens].sort(([a], [b]) => compare(a, b))) {
        if (token.programs.size) output.push(rule(program([...token.programs], 'field'), '--ui-field-token-' + token.id + ':' + literal(value) + ';'));
    }
    const emitBand = (band: string, content: string) => {
        if (!content) return;
        output.push(band === 'a' ? content : '@media #{map.get($breakpoints, ' + band + ')} {\n' + content + '}\n');
    };
    const bands = ['a', ...PRESET_BANDS] as const;
    for (const tier of PRESET_TIERS) {
        const state = stateSelector(tier);
        // Keep the former tier / whole-program / property / band precedence.
        for (const band of bands) {
            let content = '';
            for (const target of ['root', 'field'] as const) {
                for (const block of blocks.get(target + ':' + tier + ':' + band)?.values() ?? []) {
                    const selector = withState(program(block.ids, target), state);
                    let body = '', child = '';
                    for (const property of PRESET_PROPERTIES) {
                        const value = block.values.get(property);
                        if (value === undefined) continue;
                        if (target === 'field' && fieldProperties.has(property)) child += property + ':' + fieldValue(property, value) + ';';
                        else body += property + ':' + literal(value) + ';';
                    }
                    content += rule(selector, body) + rule(selector + fieldChild, child);
                }
            }
            emitBand(band, content);
        }
        for (const property of PRESET_PROPERTIES) for (const band of bands) {
            let content = '';
            const values = declarations.get(band + ':' + tier + ':' + property);
            for (const [value, ids] of [...(values ?? [])].sort(([a], [b]) => compare(a, b))) {
                const primary = withState(program(ids, 'root'), state);
                const field = withState(program(ids, 'field'), state);
                if (fieldProperties.has(property)) {
                    content += rule(primary, property + ':' + literal(value) + ';');
                    content += rule(field + fieldChild, property + ':' + fieldValue(property, value) + ';');
                } else {
                    content += rule(primary + ',' + field, property + ':' + literal(value) + ';');
                }
            }
            if (band !== 'a' || broadcast.has(tier + '\u001f' + property)) {
                for (const target of ['root', 'field'] as const) {
                    const marker = presetMarkerName(band, tier, property, target);
                    const selector = withState(root(target) + globalClass(marker), state) +
                        (target === 'field' && fieldProperties.has(property) ? fieldChild : '');
                    content += rule(selector, property + ':var(--' + marker + ');');
                }
            }
            emitBand(band, content);
        }
    }
    output.push('}\n');
    return output.join('');
}
