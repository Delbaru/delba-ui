import { normalizeComponentState, type ComponentStateValue } from '../component-state';
import { PRESET_STATES } from './Preset.config';
import type { Options } from './Preset.types';
import { definedProps, isObject, visualProps, type VisualProps as Props } from './PresetPlan';

const nativeStates = new Set<string>(PRESET_STATES);

function stateFlags(props: Props, derivedState?: ComponentStateValue): Set<string> {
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
    for (const name of normalizeComponentState(derivedState)?.split(' ') ?? []) flags.add(name);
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

export function presetValues(input: object, options: Options, derivedState?: ComponentStateValue) {
    const instance = definedProps(input);
    const authored = isObject(instance.preset) ? instance.preset : {};
    const preset = { ...visualProps(options.defaults ?? {}), ...definedProps(visualProps(authored)) };
    const states = mergeStates(authored, instance);
    const flags = stateFlags(instance, derivedState);
    const custom: Props = {};
    // Custom names have no CSS pseudo-class. Their visual props resolve directly from state tokens.
    for (const name of flags) {
        if (!nativeStates.has(name)) Object.assign(custom, visualProps(states[name] ?? {}));
    }
    const merged: Props = { ...preset, ...custom, ...instance };
    if (flags.size) merged.state = normalizeComponentState([...flags]);
    delete merged.preset;
    delete merged.states;

    return { instance, authored, preset, states, custom, merged };
}
