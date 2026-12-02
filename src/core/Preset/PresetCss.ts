import { PRESET_BANDS, PRESET_FIELD_PROPERTIES, PRESET_PROPERTIES } from './Preset.config';
import { responsiveMedia, type ResponsiveDefinition } from '../base/responsive-definition';

export type Target = 'root' | 'field';
export type Band = (typeof PRESET_BANDS)[number];
export type Media = Readonly<Record<Band, string>>;
export type FieldToken = { id: string; programs: ReadonlySet<string> };
export type PresetCssScope = 'module' | 'global';

/** A standalone stylesheet can be encountered before tokens.global.scss.
 * Establish every layer before opening utilities: a later order statement
 * cannot move a layer that the browser has already registered. */
export const PRESET_LAYER_ORDER = '@layer ui.base, ui.scale, ui.components, ui.utilities, ui.states;\n';

/** Only the shared host definition supplies the three mutually exclusive queries. */
export function presetMedia(responsive: ResponsiveDefinition): Media {
    const media = responsiveMedia(responsive);
    return { d: media.desktop, m: media.mobile, t: media.tablet };
}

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
export const presetTargetSelector = (target: Target, anchor: string, scope: PresetCssScope = 'module') =>
    target === 'field' ? anchor + presetClassSelector('ui_Field', scope) : anchor;
export const presetClassSelector = (name: string, scope: PresetCssScope = 'module') =>
    scope === 'module' ? ':global(.' + name + ')' : '.' + name;
/** Alias alternatives have exactly one class of specificity, just as their
 * original token. The matching rule and its declarations do not move. */
export function presetDeliverySelector(names: readonly string[], aliases: ReadonlyMap<string, readonly string[]> | undefined,
    scope: PresetCssScope = 'module'): string {
    const globalClass = (name: string) => presetClassSelector(name, scope);
    if (names.length === 1 && !aliases?.has(names[0]!)) return globalClass(names[0]!);
    const classes = [...new Set(names.flatMap(name => [name, ...(aliases?.get(name) ?? [])]))].sort(compare).map(globalClass);
    return classes.length === 1 ? classes[0]! : ':is(' + classes.join(',') + ')';
}
export const presetStateSelector = (tier: string) => states[tier.replace(/^explicit_/, '')] ?? '';
export const presetWithState = (selector: string, state: string) => state ? selector + ':where(' + state + ')' : selector;
export const emitPresetRule = (selector: string, body: string) => body ? selector + '{' + body + '}\n' : '';
export const PRESET_FIELD_CHILD = ' > :where([data-ui-preset-field])';

export type Property = (typeof PRESET_PROPERTIES)[number];
export type OrderedDeclaration = { selector: string; property: Property; value: string };

/** RichText preview rules can tie field specificity in ui.utilities. Keep their
 * physical writes and the font shorthand in the original static cascade. */
export const PRESET_RETAINED_FIELD_TYPOGRAPHY = [
    'font', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform',
] as const satisfies readonly Property[];
const retainedFieldTypography = new Set<string>(PRESET_RETAINED_FIELD_TYPOGRAPHY);
export const retainsPresetFieldTypography = (target: Target, property: string): boolean =>
    target === 'field' && retainedFieldTypography.has(property);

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
    const separate = () => rows.map(row => emitPresetRule(row.selector, row.property + ':' + row.value + ';')).join('');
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
        output.push(emitPresetRule(group.selector, [...group.values].map(([property, value]) => property + ':' + value + ';').join('')));
        for (const next of group.next) if (--next.incoming === 0) ready.push(next);
    }
    return output.length === groups.size ? output.join('') : separate();
}

/** Native field declarations read token values computed on the field root. */
export function isPresetFieldProperty(property: string): boolean {
    return fieldProperties.has(property);
}

export function presetFieldValue(property: string, value: string, fieldTokens: ReadonlyMap<string, FieldToken>): string {
    const token = fieldProperties.has(property) && fieldTokens.get(value);
    return token ? 'var(--ui-field-token-' + token.id + ')' : value;
}

/** One whole program keeps the shared physical property order and destinations. */
export function emitPresetBlock(selector: string, target: Target, values: ReadonlyMap<string, string>,
    fieldTokens: ReadonlyMap<string, FieldToken>): string {
    let body = '', child = '';
    for (const property of PRESET_PROPERTIES) {
        const value = values.get(property);
        if (value === undefined) continue;
        if (target === 'field' && fieldProperties.has(property))
            child += property + ':' + presetFieldValue(property, value, fieldTokens) + ';';
        else body += property + ':' + value + ';';
    }
    return emitPresetRule(selector, body) + emitPresetRule(selector + PRESET_FIELD_CHILD, child);
}

