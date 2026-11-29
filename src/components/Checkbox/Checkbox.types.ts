import type { Preset, PresetMap, PresetStates } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { BoxLayoutProps, ComponentStateValue, ResponsiveValue, StateLinkInput } from '#core';
import type { MotionChannels, SurfaceMotionOptions } from '#core/Motion';
import type { FlexProps } from '../Flex';
import type { IconProps } from '../Icon';

/** Visual slots only; the native checkbox owns both glyphs and input behavior. */
export interface CheckboxIndicatorOptions {
    box?: Preset<FlexProps>;
    icon?: Preset<IconProps>;
}

type LabelEvent = 'onClick' | 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur';

export interface CheckboxProps
    extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | LabelEvent>,
        Pick<React.LabelHTMLAttributes<HTMLLabelElement>, LabelEvent>,
        BoxLayoutProps,
        Pick<SurfaceMotionOptions, 'perspective3d' | 'parallax'> {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Preset<CheckboxProps>;
    states?: PresetStates<CheckboxProps>;
    /** Motion on the label containing the native input. */
    animate?: MotionChannels;
    /** Show the decorative checkbox; the native input and label are preserved. */
    indicator?: boolean | CheckboxIndicatorOptions;
    style?: CSSProperties;
    children?: React.ReactNode;
    indeterminate?: boolean;
    /** Vertical indicator alignment; start follows the first label line. */
    alignItems?: 'center' | 'start';
    gap?: ResponsiveValue<number>;
    state?: ComponentStateValue;
    /** Indicator size in theme units; default 24. */
    size?: ResponsiveValue<number>;
    /** Checkmark size in theme units; default 16. */
    iconSize?: ResponsiveValue<number>;
    'data-error'?: string;
    'data-point-events'?: string;
    linkState?: StateLinkInput;
}

/** Named native visual defaults authored by the consumer. */
export type CheckboxPresets = PresetMap<CheckboxProps>;
