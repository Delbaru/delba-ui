import type { CSSProperties } from 'react';
import { normalizeComponentState, type ComponentStateValue } from '../component-state';
import { PRESET_BANDS, PRESET_STATES, PRESET_STYLE_ONLY } from './Preset.config';
import type { PresetOptions } from './Preset.types';
import { definedProps, isObject, visualProps, presetSlots, type VisualProps as Props } from './PresetPlan';
import { selectPresetFragments } from './PresetFragments';
import { compiledPresetFragments } from './Preset.generated';
import styles from './Preset.module.scss';

const styleOnly = new Set<string>(PRESET_STYLE_ONLY);
const nativeStates = new Set<string>(PRESET_STATES);

// A native composition may pass already-resolved props to another primitive.
// Detect this destination's old markers; retain its earlier program on composition.
const rootMarkers = new Set<string>();
const fieldMarkers = new Set<string>();
for (const [name, value] of Object.entries(styles)) {
    if (/^(?:[dmt]_|CompiledR_)/.test(name)) rootMarkers.add(value);
    else if (/^(?:field_[dmt]_|CompiledF_)/.test(name)) fieldMarkers.add(value);
}

function stateFlags(props: Props): Set<string> {
    const normalized = normalizeComponentState(props.state as ComponentStateValue);
    const flags = new Set(normalized?.split(' ') ?? []);
    const enabled = (value: unknown) => value === true || value === 'true';
    if (enabled(props.disabled) || enabled(props['aria-disabled'])) flags.add('disabled');
    if (enabled(props.checked) || enabled(props['aria-checked'])) flags.add('checked');
    if (enabled(props.open) || enabled(props['aria-expanded'])) flags.add('open');
    if (enabled(props.selected) || enabled(props['aria-selected'])) flags.add('selected');
    if (enabled(props.active)) flags.add('active');
    if (
        enabled(props['aria-invalid']) ||
        props['aria-invalid'] === 'grammar' ||
        props['aria-invalid'] === 'spelling'
    )
        flags.add('error');
    if (enabled(props['aria-pressed'])) flags.add('pressed');
    return flags;
}

function mergeStates(preset: Props, instance: Props): Record<string, Props> {
    const defaults = isObject(preset.states) ? preset.states : {};
    const overrides = isObject(instance.states) ? instance.states : {};
    const result: Record<string, Props> = Object.create(null) as Record<string, Props>;
    for (const name of new Set([...Object.keys(defaults), ...Object.keys(overrides)])) {
        result[name] = {
            ...(isObject(defaults[name]) ? defaults[name] : {}),
            ...(isObject(overrides[name]) ? definedProps(overrides[name]) : {}),
        };
    }
    return result;
}

/** Pure and SSR-safe: props remain available to native models before layout/field extraction. */
export function resolvePresetProps<P extends object>(
    input: P,
    options: PresetOptions = {},
): P & { className: string; style: CSSProperties } {
    const instance = definedProps(input);
    const authored = isObject(instance.preset) ? instance.preset : {};
    const preset = visualProps(authored);
    const states = mergeStates(authored, instance);
    const flags = stateFlags(instance);
    const custom: Props = {};
    // Custom names have no CSS pseudo-class. Their visual props resolve directly from state tokens.
    for (const name of flags) {
        if (!nativeStates.has(name)) Object.assign(custom, visualProps(states[name] ?? {}));
    }
    const merged: Props = { ...preset, ...custom, ...instance };
    if (flags.size) merged.state = normalizeComponentState([...flags]);
    delete merged.preset;
    delete merged.states;

    const target = options.target ?? 'root';
    const oldMarkers = target === 'field' ? fieldMarkers : rootMarkers;
    const incoming = typeof instance.className === 'string'
        ? instance.className.split(/\s+/).filter(Boolean) : [];
    const reResolved = incoming.some(name => oldMarkers.has(name));
    const classNames = [styles.Preset, target === 'field' ? styles.Field : undefined, ...incoming];
    const variables: Record<string, string> = {};
    const targetKey = target === 'field' ? 'field_' : '';
    const targetVariable = target === 'field' ? 'field-' : '';
    const explicitStates = isObject(instance.states) ? instance.states : {};
    // Most primitives have only explicit visual props. Their former base
    // tier would be an exact duplicate, so never format that tier at all.
    const hasDefaults = [...Object.keys(preset), ...Object.keys(custom)]
        .some(name => !Object.hasOwn(instance, name));
    const slots = presetSlots(hasDefaults ? merged : instance, instance, states, explicitStates, options.nativeOnly);
    // A composed primitive can retain a previous style-only prop or state
    // that is no longer present in its props. Keep that program; fresh
    // inline variables override the same reserved slots exactly as before.
    const compiled = reResolved ? { classes: [], remaining: slots }
        : selectPresetFragments(slots, compiledPresetFragments, styles, target);
    classNames.push(...compiled.classes);
    // Unknown or unsafe-to-compile CSS values keep the original isolated
    // fallback. The compact plan broadcasts only when all old bands agreed.
    for (const slot of compiled.remaining) {
        for (const band of slot.band === 'a' ? PRESET_BANDS : [slot.band]) {
            const key = `${targetKey}${band}_${slot.tier}_${slot.property.replaceAll('-', '_')}`;
            const className = styles[key];
            if (!className) continue;
            classNames.push(className);
            variables[`--preset-${targetVariable}${band}-${slot.tier}-${slot.property}`] = slot.value;
        }
    }
    merged.className = [...new Set(classNames.filter(Boolean))].join(' ');
    merged.style = {
        ...(isObject(preset.style) ? preset.style : {}),
        ...(instance.style as CSSProperties | undefined),
        ...variables,
    };
    for (const name of styleOnly) delete merged[name];
    return merged as P & { className: string; style: CSSProperties };
}
