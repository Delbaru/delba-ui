import { PRESET_BANDS, PRESET_FIELD_PROPERTIES, PRESET_PROPERTIES, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { compiledPresetClass, presetMarkerName } from '../../src/core/Preset/PresetPrograms';
import { responsiveMedia, type ResponsiveDefinition } from '../../src/core/base/responsive-definition';

type Target = 'root' | 'field';
type Band = (typeof PRESET_BANDS)[number];
type Media = Readonly<Record<Band, string>>;

/** Only the shared host definition supplies the three mutually exclusive queries. */
export function presetMedia(responsive: ResponsiveDefinition): Media {
    const media = responsiveMedia(responsive);
    return { d: media.desktop, m: media.mobile, t: media.tablet };
}
type Block = { ids: string[]; values: Map<string, string> };
type FieldToken = { id: string; programs: Set<string> };
type Emission = {
    version: string;
    media: Media;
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
const root = (target: Target, anchor: string) => target === 'field' ? anchor + ':global(.ui_Field)' : anchor;
const globalClass = (name: string) => ':global(.' + name + ')';
const program = (ids: readonly string[], target: Target, anchor = '&') => {
    const classes = [...ids].sort(compare).map(id => globalClass(compiledPresetClass(id, target)));
    return root(target, anchor) + (classes.length === 1 ? classes[0] : ':is(' + classes.join(',') + ')');
};
const stateSelector = (tier: string) => states[tier.replace(/^explicit_/, '')] ?? '';
const withState = (selector: string, state: string) => state ? selector + ':where(' + state + ')' : selector;
// The compiler admits only safe CSS literals; direct CSS preserves their tokens.
const literal = (value: string) => value;
const rule = (selector: string, body: string) => body ? selector + '{' + body + '}\n' : '';
const fieldChild = ' > :where([data-ui-preset-field])';

/** One native nested selector per tier factors the state predicate out of
 * every leaf. The parent is a single compound with zero-specificity state
 * test, so & has exactly the former root specificity (no :is-list inflation).
 * Keep real local CSS Module anchors and global marker/program IDs. */
export function emitPresetStyles({ version, media, broadcast, blocks, declarations, fieldTokens }: Emission): string {
    const output = [
        '/* AUTO-GENERATED: tools/utilities. Do not edit. */\n',
        '@layer ui.utilities {\n',
    ];
    const fieldValue = (property: string, value: string) => {
        const token = fieldProperties.has(property) && fieldTokens.get(value);
        return token ? 'var(--ui-field-token-' + token.id + ')' : literal(value);
    };
    for (const [value, token] of [...fieldTokens].sort(([a], [b]) => compare(a, b))) {
        if (token.programs.size) output.push(rule(program([...token.programs], 'field', '.ui_Preset'), '--ui-field-token-' + token.id + ':' + literal(value) + ';'));
    }
    const bands = ['a', ...PRESET_BANDS] as const;
    for (const tier of PRESET_TIERS) {
        output.push(withState('.ui_Preset', stateSelector(tier)) + '{\n');
        // Within a run without unconditional rules the host queries cannot
        // overlap. Each viewport sees the same sequence of leaves; flush on
        // every unconditional barrier to retain shorthand/longhand order and
        // the previous behaviour at fractional gaps between media bands.
        const pending: Record<Band, string[]> = { d: [], m: [], t: [] };
        const flush = () => {
            for (const band of PRESET_BANDS) {
                if (!pending[band].length) continue;
                output.push('@media ' + media[band] + '{\n', ...pending[band], '}\n');
                pending[band].length = 0;
            }
        };
        const emitBand = (band: Band | 'a', content: string) => {
            if (!content) return;
            if (band === 'a') {
                flush();
                output.push(content);
            } else pending[band].push(content);
        };
        // Keep the former tier / whole-program / property / band precedence.
        for (const band of bands) {
            let content = '';
            for (const target of ['root', 'field'] as const) {
                for (const block of blocks.get(target + ':' + tier + ':' + band)?.values() ?? []) {
                    const selector = program(block.ids, target);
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
                const primary = program(ids, 'root');
                const field = program(ids, 'field');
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
                    const selector = root(target, '&') + globalClass(marker) +
                        (target === 'field' && fieldProperties.has(property) ? fieldChild : '');
                    content += rule(selector, property + ':var(--' + marker + ');');
                }
            }
            emitBand(band, content);
        }
        flush();
        output.push('}\n');
    }
    output.push('}\n', '.Version_' + version + '{--ui-preset-version:1;}\n');
    return output.join('');
}
