import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { ComponentStateValue, Responsive, StateLinkInput } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';

export interface Props
    extends BoxContract.Props, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type'> {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
    };
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    /** Motion on the label containing the native input. */

    style?: CSSProperties;
    children?: React.ReactNode;
    gap?: Responsive<number>;
    state?: ComponentStateValue;
    'data-point-events'?: string;
    link_state?: StateLinkInput;
}
