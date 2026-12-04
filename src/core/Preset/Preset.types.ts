import type { UtilityProperty } from '../utilities/registry';
import type { PRESET_NATIVE_VISUAL, PRESET_STYLE_PROPERTIES } from './Preset.config';

type VisualKey = UtilityProperty | keyof typeof PRESET_STYLE_PROPERTIES;
type NativeVisualKey = (typeof PRESET_NATIVE_VISUAL)[number];

/** A preset is visual data. Native attributes, refs and event handlers remain instance props. */
type VisualStyle<P> = Partial<Pick<P, Extract<keyof P, VisualKey | NativeVisualKey>>>;
/** Native multi-surface configuration is resolved by its owner; state styles target the surface. */
export type States<P> = Readonly<
    Record<string, Partial<Pick<P, Extract<keyof P, VisualKey>>> | undefined>
>;
export type Style<P> = VisualStyle<P> & { readonly states?: States<P> };
export type Map<P> = Readonly<Record<string, Style<P>>>;
export interface Props<P> {
    preset?: Style<P>;
    states?: States<P>;
}

export interface Options {
    /** Native visual defaults; authored preset and instance props remain stronger. */
    defaults?: Readonly<Record<string, unknown>>;
    /** Input/Textarea keep layout on their root and paint their marked control surface. */
    target?: 'root' | 'field';
    /** Native props whose meaning is owned by this component, not generic CSS utilities. */
    nativeOnly?: readonly string[];
}
