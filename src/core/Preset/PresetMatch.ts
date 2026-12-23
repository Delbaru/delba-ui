import { isObject, isPresetVisualProperty, type VisualProps as Props } from './PresetPlan';
import { compiledPresetClass, presetValueKey, type CompiledSurface } from './PresetPrograms';

type Match = {
    preset: Props;
    instance: Props;
    authored: Props;
    omitted: readonly string[];
    target: 'root' | 'field';
    surfaces: Readonly<Record<string, readonly CompiledSurface[] | undefined>>;
};

/** A source surface proves all raw visual compartments before admitting one
 * final program. Unknown inputs keep the same planner and canonical fallback. */
export function preparedClasses({ preset, instance, authored, omitted, target, surfaces }: Match) {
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
    for (const key of keys) for (const surface of surfaces[key] ?? []) {
        if (checked.has(surface)) continue;
        checked.add(surface);
        if (surface.target !== target || surface.nativeOnly.length !== omitted.length || surface.nativeOnly.some(name => !omitted.includes(name))) continue;
        if (equal(surface.preset, base) && equal(surface.instance, explicit) &&
            statesEqual(surface.presetStates, baseStates) && statesEqual(surface.instanceStates, explicitStates))
            return [compiledPresetClass(surface.id, target)];
    }
    return;
}
