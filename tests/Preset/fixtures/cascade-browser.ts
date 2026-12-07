import { PRESET_PROPERTIES } from '../../../src/core/Preset/Preset.config';
import { presetVariableSlot } from '../../../src/core/Preset/PresetPrograms';

export type PresetSnapshot = Record<string, Record<string, string>>;

// The identical browser fixture runs on the old and compact namespace.
const programClass = /^(?:ui_preset_[RF]_[a-f0-9]{12}|du[RF]_[A-Za-z0-9_-]{8})$/;
const fallbackClass = /^(?:ui_pm2_[rf]|duv[RF])[0-9a-z]+$/;
const rootProgramClass = /^(?:ui_preset_R_[a-f0-9]{12}|duR_[A-Za-z0-9_-]{8})$/;

/** Capture actual computed styles after CSS Modules, layout and the selected
 * browser interaction. This probe must run in a real browser, not jsdom. */
export function capturePresetStyles(root: ParentNode = document): PresetSnapshot {
    const view = (root instanceof Document ? root : root.ownerDocument)?.defaultView;
    if (!view) throw new Error('The probe needs a live document');
    const nodes = [...root.querySelectorAll<HTMLElement>('[data-preset-probe-node]')];
    const compiled = root.querySelector<HTMLElement>('[data-preset-probe-compiled] > *');
    if (!nodes.length || !compiled) throw new Error('PresetCascadeFixture is not mounted');
    if (![...compiled.classList].some(name => rootProgramClass.test(name)))
        throw new Error('Prepared program not admitted; check the actual CSS Module Version export');
    const dynamic = nodes.find(node => node.dataset.presetProbeNode === 'state-none');
    if (!dynamic || !Array.from({ length: dynamic.style.length }, (_, i) => dynamic.style.item(i))
        .some(name => presetVariableSlot(name, dynamic.style.getPropertyValue(name), 'root')))
        throw new Error('The runtime-only value did not exercise canonical fallback');
    const field = nodes.find(node => node.dataset.presetProbeNode === 'field-root-composed');
    if (!field || !field.classList.contains('ui_Field'))
        throw new Error('The field destination is missing from the composed surface');
    const result: PresetSnapshot = {};
    for (const [id, node] of [
        ['compiled', compiled] as const,
        ...nodes.map(node => [node.dataset.presetProbeNode!, node] as const),
    ]) {
        if (Object.hasOwn(result, id)) throw new Error('Duplicate probe node: ' + id);
        const style = view.getComputedStyle(node);
        result[id] = Object.fromEntries(PRESET_PROPERTIES.map(name => [name, style.getPropertyValue(name)]));
    }
    return result;
}

export function comparePresetStyles(baseline: PresetSnapshot, candidate: PresetSnapshot) {
    const differences: { id: string; property: string; baseline?: string; candidate?: string }[] = [];
    let comparisons = 0;
    for (const id of new Set([...Object.keys(baseline), ...Object.keys(candidate)])) {
        const before = baseline[id];
        const after = candidate[id];
        if (!before || !after) {
            differences.push({ id, property: '<node>' });
            continue;
        }
        for (const property of new Set([...Object.keys(before), ...Object.keys(after)])) {
            comparisons++;
            if (before[property] !== after[property])
                differences.push({ id, property, baseline: before[property], candidate: after[property] });
        }
    }
    if (!comparisons || differences.length)
        throw new Error(JSON.stringify({ comparisons, differenceCount: differences.length, differences: differences.slice(0, 40) }));
    return { comparisons, differences: 0 };
}

/** A selector count is the number of top-level selector-list members, not
 * the number of alternatives nested inside :is(), :not() or :where(). */
function selectorCount(selector: string) {
    if (!selector.trim()) return 0;
    let count = 1, parentheses = 0, brackets = 0, quote = '', escaped = false;
    for (const char of selector) {
        if (escaped) { escaped = false; continue; }
        if (char === '\\') { escaped = true; continue; }
        if (quote) { if (char === quote) quote = ''; continue; }
        if (char === '"' || char === "'") { quote = char; continue; }
        if (char === '[') brackets++;
        else if (char === ']') brackets--;
        else if (!brackets && char === '(') parentheses++;
        else if (!brackets && char === ')') parentheses--;
        else if (!brackets && !parentheses && char === ',') count++;
    }
    return count;
}

/** CSSOM counters have distinct denominators. Include nesting parents in
 * CSSStyleRule count, report leaves separately, and do not count media as styles. */
export function captureCssom(doc: Document = document, include: (sheet: CSSStyleSheet) => boolean = () => true) {
    const stats = {
        styleRules: 0, leafStyleRules: 0, nestingParents: 0, selectors: 0, styleDeclarations: 0,
        mediaRules: 0, otherGroupingRules: 0, nestedDeclarationRules: 0, nestedDeclarations: 0, otherRules: 0,
        totalRules: 0, readableSheets: 0, unreadableSheets: [] as string[],
    };
    const visited = new Set<CSSStyleSheet>();
    const visit = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
            stats.totalRules++;
            const nested = (rule as CSSRule & { cssRules?: CSSRuleList }).cssRules;
            if (rule.type === CSSRule.STYLE_RULE) {
                const style = rule as CSSStyleRule;
                stats.styleRules++;
                stats.selectors += selectorCount(style.selectorText);
                stats.styleDeclarations += style.style.length;
                if (nested?.length) stats.nestingParents++;
                else stats.leafStyleRules++;
            } else if (rule.type === CSSRule.MEDIA_RULE) stats.mediaRules++;
            else if (nested) stats.otherGroupingRules++;
            else if (rule.constructor.name === 'CSSNestedDeclarations') {
                stats.nestedDeclarationRules++;
                stats.nestedDeclarations += (rule as CSSRule & { style: CSSStyleDeclaration }).style.length;
            } else stats.otherRules++;
            if (nested) visit(nested);
            if (rule.type === CSSRule.IMPORT_RULE) {
                const imported = (rule as CSSImportRule).styleSheet;
                if (imported) visitSheet(imported);
            }
        }
    };
    const visitSheet = (sheet: CSSStyleSheet) => {
        if (visited.has(sheet)) return;
        visited.add(sheet);
        let rules: CSSRuleList;
        try { rules = sheet.cssRules; }
        catch { stats.unreadableSheets.push(sheet.href ?? '<inline>'); return; }
        stats.readableSheets++;
        visit(rules);
    };
    for (const sheet of [...Array.from(doc.styleSheets), ...doc.adoptedStyleSheets])
        if (include(sheet)) visitSheet(sheet);
    return stats;
}

/** Use the actual ui_Preset export from the revision's CSS Module. Count
 * complete class/style attribute values in UTF-8 bytes, not just owned markers. */
export function capturePresetPayload(rootClass: string, root: ParentNode = document) {
    if (!rootClass || /\s/.test(rootClass)) throw new Error('Expected the actual single local root class');
    const elements = [...root.querySelectorAll<Element>('*')];
    const preset = elements.filter(node => node.classList.contains(rootClass));
    if (!preset.length) throw new Error('No matching Preset nodes');
    const encoder = new TextEncoder();
    const program = new Set<string>(), fallback = new Set<string>();
    let programOccurrences = 0, fallbackOccurrences = 0, classBytes = 0, styleBytes = 0;
    for (const node of preset) {
        classBytes += encoder.encode(node.getAttribute('class') ?? '').length;
        styleBytes += encoder.encode(node.getAttribute('style') ?? '').length;
        for (const name of node.classList) {
            if (programClass.test(name)) {
                programOccurrences++;
                program.add(name);
            }
            if (fallbackClass.test(name)) {
                fallbackOccurrences++;
                fallback.add(name);
            }
        }
    }
    return { domNodes: elements.length, presetNodes: preset.length, classBytes, styleBytes,
        programOccurrences, fallbackOccurrences, uniquePrograms: program.size, uniqueFallback: fallback.size };
}

/** The candidate must eliminate typography fallback from the real heading
 * while retaining its unknown runtime color. Never apply this assertion to
 * the baseline, which intentionally still has the old admission behaviour. */
export function captureHeadingBudget(root: ParentNode = document) {
    const heading = root.querySelector<HTMLElement>('[data-preset-probe-node="typography-partial"]');
    if (!heading) throw new Error('Heading fixture is not mounted');
    const classes = [...heading.classList];
    const compactPrograms = classes.filter(name => /^duR_[A-Za-z0-9_-]{8}$/.test(name));
    const variables = Array.from({ length: heading.style.length }, (_, index) => heading.style.item(index));
    const fallbackSlots = variables.flatMap(name => {
        const slot = presetVariableSlot(name, heading.style.getPropertyValue(name), 'root');
        return slot ? [slot] : [];
    });
    return {
        classCount: classes.length,
        programCount: classes.filter(name => programClass.test(name)).length,
        compactProgramCount: compactPrograms.length,
        fallbackCount: classes.filter(name => fallbackClass.test(name)).length,
        fallbackVariables: fallbackSlots.length,
        styleDeclarations: variables.length,
        typographyFallback: fallbackSlots.filter(slot => /^(font-|line-height|letter-spacing|text-transform)/.test(slot.property)).length,
        dynamicColor: fallbackSlots.some(slot => slot.property === 'color'),
        classBytes: new TextEncoder().encode(heading.getAttribute('class') ?? '').length,
        styleBytes: new TextEncoder().encode(heading.getAttribute('style') ?? '').length,
    };
}

export function assertHeadingBudget(root: ParentNode = document) {
    const budget = captureHeadingBudget(root);
    if (budget.typographyFallback !== 0 || !budget.dynamicColor || budget.compactProgramCount === 0)
        throw new Error('Heading budget failed: ' + JSON.stringify(budget));
    return budget;
}
