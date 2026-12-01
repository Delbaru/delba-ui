import { PRESET_BANDS, PRESET_FIELD_PROPERTIES, PRESET_PROPERTIES, PRESET_TIERS } from '../../src/core/Preset/Preset.config';
import { compiledPresetClass, presetMarkerName, PRESET_FALLBACK_SCHEMA } from '../../src/core/Preset/PresetPrograms';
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
    aliases?: ReadonlyMap<string, readonly string[]>;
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
/** Alias alternatives have exactly one class of specificity, just as their
 * original token. The matching rule and its declarations do not move. */
function deliverySelector(names: readonly string[], aliases: ReadonlyMap<string, readonly string[]> | undefined): string {
    if (names.length === 1 && !aliases?.has(names[0]!)) return globalClass(names[0]!);
    const classes = [...new Set(names.flatMap(name => [name, ...(aliases?.get(name) ?? [])]))].sort(compare).map(globalClass);
    return classes.length === 1 ? classes[0]! : ':is(' + classes.join(',') + ')';
}
const stateSelector = (tier: string) => states[tier.replace(/^explicit_/, '')] ?? '';
const withState = (selector: string, state: string) => state ? selector + ':where(' + state + ')' : selector;
// The compiler admits only safe CSS literals; direct CSS preserves their tokens.
const literal = (value: string) => value;
const rule = (selector: string, body: string) => body ? selector + '{' + body + '}\n' : '';
const fieldChild = ' > :where([data-ui-preset-field])';

type Property = (typeof PRESET_PROPERTIES)[number];
type OrderedDeclaration = { selector: string; property: Property; value: string };

// Explicit CSS cascade dependencies (only supported physical properties).
// Other properties can move across one another without changing which
// longhand declaration wins. Never infer this from spelling/prefixes.
export const PRESET_CASCADE_EDGES: readonly (readonly [Property, Property])[] = [
    ['padding', 'padding-top'], ['padding', 'padding-right'],
    ['padding', 'padding-bottom'], ['padding', 'padding-left'],
    ['margin', 'margin-top'], ['margin', 'margin-right'],
    ['margin', 'margin-bottom'], ['margin', 'margin-left'],
    ['border-radius', 'border-top-left-radius'], ['border-radius', 'border-top-right-radius'],
    ['border-radius', 'border-bottom-right-radius'], ['border-radius', 'border-bottom-left-radius'],
    ['gap', 'row-gap'], ['gap', 'column-gap'],
    ['border-width', 'border'], ['border-style', 'border'], ['border-color', 'border'],
    ['border', 'border-top'], ['border', 'border-right'], ['border', 'border-bottom'], ['border', 'border-left'],
    ['font', 'font-size'], ['font', 'font-weight'], ['font', 'line-height'], ['font', 'font-family'],
    ['overflow', 'overflow-x'], ['overflow', 'overflow-y'],
];
const independent = [
    'display', 'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height',
    'background', 'position', 'top', 'bottom', 'left', 'right', 'color', '--field-placeholder-color',
    'flex-direction', 'flex-wrap', 'align-items', 'align-self', 'justify-content', 'justify-items',
    'align-content', 'grid-auto-flow', 'grid-template-columns', 'grid-template-rows',
    'grid-column-end', 'grid-row-end', 'grid-column-start', 'grid-row-start',
    'text-transform', 'letter-spacing', 'text-align', 'white-space', 'object-fit', 'object-position',
    'flex-grow', 'flex-shrink', 'aspect-ratio', 'opacity', 'cursor', 'z-index', 'box-shadow',
] as const satisfies readonly Property[];

/** A new property or reordered dependency must be reviewed before sharing
 * phases; otherwise the conservative original property order is used. */
export function presetPropertyPhases(): readonly (readonly Property[])[] {
    const classified = new Set<Property>([...independent, ...PRESET_CASCADE_EDGES.flat()]);
    const rank = new Map<Property, number>();
    const phases: Property[][] = [];
    if (classified.size !== PRESET_PROPERTIES.length ||
        PRESET_PROPERTIES.some(property => !classified.has(property)))
        return PRESET_PROPERTIES.map(property => [property]);
    for (const property of PRESET_PROPERTIES) {
        let phase = 0;
        for (const [before, after] of PRESET_CASCADE_EDGES) {
            if (after !== property) continue;
            const prior = rank.get(before);
            if (prior === undefined) return PRESET_PROPERTIES.map(value => [value]);
            phase = Math.max(phase, prior + 1);
        }
        rank.set(property, phase);
        (phases[phase] ??= []).push(property);
    }
    return phases;
}

/** Coalesce identical selectors across independent properties, but retain
 * each property's complete selector order even for artificial combinations
 * of program classes. A cyclic order cannot be factored, so use the input. */
export function emitOrderedDeclarations(rows: readonly OrderedDeclaration[]): string {
    type Group = { selector: string; values: Map<Property, string>; next: Set<Group>; incoming: number };
    const separate = () => rows.map(row => rule(row.selector, row.property + ':' + row.value + ';')).join('');
    const selectors = new Set<string>();
    const repeated = rows.some(row => {
        if (selectors.has(row.selector)) return true;
        selectors.add(row.selector);
        return false;
    });
    if (!repeated) return separate();
    const groups = new Map<string, Group>();
    const last = new Map<Property, Group>();
    for (const { selector, property, value } of rows) {
        let group = groups.get(selector);
        if (!group) {
            group = { selector, values: new Map(), next: new Set(), incoming: 0 };
            groups.set(selector, group);
        }
        if (group.values.has(property)) return separate();
        group.values.set(property, value);
        const previous = last.get(property);
        if (previous && !previous.next.has(group)) {
            previous.next.add(group);
            group.incoming++;
        }
        last.set(property, group);
    }
    const ready = [...groups.values()].filter(group => group.incoming === 0);
    const output: string[] = [];
    for (let index = 0; index < ready.length; index++) {
        const group = ready[index]!;
        output.push(rule(group.selector, [...group.values].map(([property, value]) => property + ':' + value + ';').join('')));
        for (const next of group.next) if (--next.incoming === 0) ready.push(next);
    }
    return output.length === groups.size ? output.join('') : separate();
}

/** One native nested selector per tier factors the state predicate out of
 * every leaf. The parent is a single compound with zero-specificity state
 * test, so & has exactly the former root specificity (no :is-list inflation).
 * Keep real local CSS Module anchors and global marker/program IDs. */
export function emitPresetStyles({ version, media, broadcast, blocks, declarations, fieldTokens, aliases }: Emission): string {
    const program = (ids: readonly string[], target: Target, anchor = '&') =>
        root(target, anchor) + deliverySelector(ids.map(id => compiledPresetClass(id, target)), aliases);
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
    const phases = presetPropertyPhases();
    for (const tier of PRESET_TIERS) {
        output.push(withState('.ui_Preset', stateSelector(tier)) + '{\n');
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
                    if (fieldProperties.has(property)) {
                        rows.push({ selector: primary, property, value: literal(value) });
                        rows.push({ selector: field + fieldChild, property, value: fieldValue(property, value) });
                    } else {
                        rows.push({ selector: primary + ',' + field, property, value: literal(value) });
                    }
                }
                if (band !== 'a' || broadcast.has(tier + '\u001f' + property)) {
                    for (const target of ['root', 'field'] as const) {
                        const marker = presetMarkerName(band, tier, property, target);
                        const selector = root(target, '&') + deliverySelector([marker], aliases) +
                            (target === 'field' && fieldProperties.has(property) ? fieldChild : '');
                        rows.push({ selector, property, value: 'var(--' + marker + ')' });
                    }
                }
            }
            emitBand(band, emitOrderedDeclarations(rows));
        }
        output.push('}\n');
    }
    output.push('}\n', '.' + PRESET_FALLBACK_SCHEMA + '{--ui-preset-fallback-schema:3;}\n',
        '.Version_' + version + '{--ui-preset-version:1;}\n');
    return output.join('');
}
