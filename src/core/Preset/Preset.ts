import type { CSSProperties } from 'react';
import { normalizeComponentState, type ComponentStateValue } from '../component-state';
import { PRESET_STATES, PRESET_STYLE_ONLY } from './Preset.config';
import type { PresetOptions } from './Preset.types';
import { definedProps, isObject, isPresetVisualProperty, visualProps, presetSlots, mergePresetSlots, type PresetSlot, type VisualProps as Props } from './PresetPlan';
import { PRESET_ROOT_CLASS, PRESET_FIELD_CLASS, PRESET_FALLBACK_SCHEMA, compiledPresetClass, compiledPresetId, ownsCompiledPresetClass, ownsPresetMarker, ownsPresetVariable, presetFallbackMarkers, compactPresetClasses, expandPresetClass, presetVariableSlot, presetValueKey, programSlots, selectPresetPrograms, type CompiledSurface } from './PresetPrograms';
import { compiledPresetPrograms, compiledPresetAtoms, compiledPresetVersion, compiledPresetEntries, compiledPresetSurfaces, compiledPresetBroadcast, compiledPresetBundles, compiledPresetBundleEntries } from './Preset.generated';
import styles from './du.g.module.css';

const styleOnly = new Set<string>(PRESET_STYLE_ONLY);
const nativeStates = new Set<string>(PRESET_STATES);
const bundleLengths = new Set(Object.values(compiledPresetBundles).flatMap(bundle => bundle ? [bundle.members.length] : []));

// A native composition may pass already-resolved props to another primitive.
// Detect this destination's old markers; retain its earlier program on composition.
function incomingProgram(name: string, target: 'root' | 'field') {
    if (!styles['Version_' + compiledPresetVersion]) return undefined;
    const id = compiledPresetId(name, target);
    return id === undefined ? undefined : compiledPresetEntries[id];
}

function previousSlots(incoming: readonly string[], style: unknown, target: 'root' | 'field'): PresetSlot[] {
    // Recovery is needed only for an already-resolved composition. Ordinary
    // module startup does not expand every generated program twice.
    const result = incoming.flatMap(name => {
        const members = styles['Version_' + compiledPresetVersion]
            ? expandPresetClass(name, target, compiledPresetBundleEntries) : [name];
        return members.flatMap(member => {
            const program = incomingProgram(member, target);
            return program ? programSlots(program.anchor, program) : [];
        });
    });
    if (isObject(style)) for (const [name, value] of Object.entries(style)) {
        if (typeof value !== 'string') continue;
        const slot = presetVariableSlot(name, value, target);
        if (slot) result.push(slot);
    }
    return result;
}

/** A source surface proves all raw visual compartments before admitting one
 * final program. Unknown inputs keep the same planner and canonical fallback. */
function preparedClasses(preset: Props, instance: Props, authored: Props, flags: Set<string>,
    omitted: readonly string[], target: 'root' | 'field'): string[] | undefined {
    if (!styles['Version_' + compiledPresetVersion] || [...flags].some(name => !nativeStates.has(name))) return undefined;
    const rawProps = (value: Props, inspectDescriptors = false): Record<string, string> | undefined => {
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== null && prototype !== Object.prototype) return;
        const result: Record<string, string> = Object.create(null);
        // The resolver already copied ordinary props into plain data. Only
        // raw nested state objects require descriptor inspection.
        for (const name of inspectDescriptors ? Object.getOwnPropertyNames(value) : Object.keys(value)) {
            if (omitted.includes(name) || !isPresetVisualProperty(name)) continue;
            const descriptor = inspectDescriptors ? Object.getOwnPropertyDescriptor(value, name) : undefined;
            if (descriptor && (descriptor.get || descriptor.set || !descriptor.enumerable)) return;
            const entry = descriptor ? descriptor.value : value[name];
            if (entry === undefined) continue;
            const key = presetValueKey(name, entry);
            if (key === undefined) return;
            result[name] = key;
        }
        return result;
    };
    const rawStates = (value: unknown): Record<string, Record<string, string>> | undefined => {
        const result: Record<string, Record<string, string>> = Object.create(null);
        if (value === undefined) return result;
        if (!isObject(value) || (Object.getPrototypeOf(value) !== null && Object.getPrototypeOf(value) !== Object.prototype)) return;
        for (const [name, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
            if (descriptor.get || descriptor.set || !descriptor.enumerable || !isObject(descriptor.value)) return;
            const props = rawProps(descriptor.value, true);
            if (!props) return;
            result[name] = props;
        }
        return result;
    };
    const base = rawProps(preset), explicit = rawProps(instance);
    const baseStates = rawStates(authored.states), explicitStates = rawStates(instance.states);
    if (!base || !explicit || !baseStates || !explicitStates) return;
    const equal = (expected: Readonly<Record<string, string>>, actual: Record<string, string>) =>
        Object.keys(expected).length === Object.keys(actual).length && Object.entries(expected).every(([name, raw]) => actual[name] === raw);
    const statesEqual = (expected: CompiledSurface['presetStates'], actual: Record<string, Record<string, string>>) =>
        Object.keys(expected).length === Object.keys(actual).length && Object.entries(expected).every(([name, props]) => actual[name] && equal(props, actual[name]!));
    const checked = new Set<CompiledSurface>();
    const keys = [...Object.values(base), ...Object.values(explicit),
        ...Object.values(baseStates).flatMap(Object.values), ...Object.values(explicitStates).flatMap(Object.values)];
    for (const key of keys) for (const surface of compiledPresetSurfaces[key] ?? []) {
        if (checked.has(surface)) continue;
        checked.add(surface);
        if (surface.target !== target || surface.nativeOnly.length !== omitted.length || surface.nativeOnly.some(name => !omitted.includes(name))) continue;
        if (equal(surface.preset, base) && equal(surface.instance, explicit) &&
            statesEqual(surface.presetStates, baseStates) && statesEqual(surface.instanceStates, explicitStates))
            return [compiledPresetClass(surface.id, target)];
    }
    return;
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
        // An explicit native state is already projected from the raw object
        // by the final tier, including prototype/non-enumerable getters.
        if (nativeStates.has(name) && !isObject(defaults[name])) continue;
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
    const preset = { ...visualProps(options.defaults ?? {}), ...definedProps(visualProps(authored)) };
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
    const incoming = typeof instance.className === 'string'
        ? instance.className.split(/\s+/).filter(Boolean) : [];
    const ownedMarker = (name: string) => ownsPresetMarker(name, target) || ownsCompiledPresetClass(name, target);
    const reResolved = incoming.some(ownedMarker);
    const classNames = [target === 'field' ? PRESET_FIELD_CLASS : undefined, ...incoming.filter(name => !ownedMarker(name))];
    const variables: Record<string, string> = {};
    const explicitStates = isObject(instance.states) ? instance.states : {};
    // Most primitives have only explicit visual props. Their former base
    // tier would be an exact duplicate, so never format that tier at all.
    const hasDefaults = [...Object.keys(preset), ...Object.keys(custom)]
        .some(name => !Object.hasOwn(instance, name));
    const prepared = !reResolved ? preparedClasses(preset, instance, authored, flags, options.nativeOnly ?? [], target) : undefined;
    const fresh = prepared ? [] : presetSlots(hasDefaults ? merged : instance, instance, states, explicitStates, options.nativeOnly, compiledPresetAtoms);
    const slots = reResolved ? mergePresetSlots(previousSlots(incoming, instance.style, target), fresh) : fresh;
    // Rebuild a composed surface's program so stale direct classes cannot
    // compete by stylesheet order with fresh declarations of the same tier.
    const compiled = prepared ? { classes: prepared, remaining: [] } : selectPresetPrograms(slots, compiledPresetPrograms, styles, target, compiledPresetVersion);
    const currentVersion = Boolean(styles['Version_' + compiledPresetVersion]);
    const compactFallback = Boolean(styles[PRESET_FALLBACK_SCHEMA]);
    const delivery = [...compiled.classes];
    // Unknown or unsafe-to-compile values still use the same canonical
    // variables. Only their selector tokens may be replaced by an exact alias.
    for (const slot of compiled.remaining) for (const key of presetFallbackMarkers(slot, target, compiledPresetBroadcast, currentVersion, compactFallback)) {
        delivery.push(key);
        variables['--' + key] = slot.value;
    }
    const otherTarget = target === 'root' ? 'field' : 'root';
    // An empty Preset plan does not need the scoped anchor. Preserve it for
    // the other destination of a composed field/root, including stale tokens.
    const needsAnchor = delivery.length > 0 || incoming.some(name =>
        ownsPresetMarker(name, otherTarget) || ownsCompiledPresetClass(name, otherTarget));
    const retained = classNames.filter(name => name && name !== styles[PRESET_ROOT_CLASS]);
    merged.className = [...new Set([
        ...(needsAnchor ? [styles[PRESET_ROOT_CLASS]] : []),
        ...retained,
        ...(bundleLengths.has(delivery.length) ? compactPresetClasses(delivery, compiledPresetBundles, target, currentVersion) : delivery),
    ].filter(Boolean))].join(' ');
    const inline = isObject(instance.style) ? Object.fromEntries(Object.entries(instance.style).filter(([name]) =>
        !ownsPresetVariable(name, target))) : {};
    merged.style = {
        ...(isObject(preset.style) ? preset.style : {}),
        ...inline,
        ...variables,
    };
    for (const name of styleOnly) if (!options.nativeOnly?.includes(name)) delete merged[name];
    return merged as P & { className: string; style: CSSProperties };
}
