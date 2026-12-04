import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { ComponentStateValue, Responsive, StateLinkInput } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';
import type { Props as FlexProps } from '../Flex';
import type { Props as IconProps } from '../Icon';

/** Visual slots only; the native checkbox owns both glyphs and input behavior. */
export interface IndicatorOptions {
    box?: Style<FlexProps>;
    icon?: Style<IconProps>;
}

type LabelEvent = 'onClick' | 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur';

export interface Props
    extends BoxContract.Props, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | LabelEvent>,
        Pick<React.LabelHTMLAttributes<HTMLLabelElement>, LabelEvent> {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
    };
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    /** Motion on the label containing the native input. */

    /** Show the decorative checkbox; the native input and label are preserved. */
    indicator?: boolean | IndicatorOptions;
    style?: CSSProperties;
    children?: React.ReactNode;
    indeterminate?: boolean;
    /** Vertical indicator alignment; start follows the first label line. */
    align?: 'center' | 'start';
    gap?: Responsive<number>;
    state?: ComponentStateValue;
    /** Indicator size in theme units; default 24. */
    size?: Responsive<number>;
    /** Checkmark size in theme units; default 16. */
    icon_size?: Responsive<number>;
    'data-error'?: string;
    'data-point-events'?: string;
    link_state?: StateLinkInput;
}
