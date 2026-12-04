import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { ComponentStateValue, Responsive, StateLinkInput } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';

export interface Props
    extends BoxContract.Props, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
    };
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    /** Motion on the label containing the native input. */

    /** Show the decorative radio indicator; the native input remains accessible. */
    indicator?: boolean;
    style?: CSSProperties;
    children?: React.ReactNode;
    gap?: Responsive<number>;
    state?: ComponentStateValue;
    // Цвет отмеченного состояния: success (зелёный, дефолт — «правильный ответ») / primary (синий — «выбран»).
    tone?: 'success' | 'primary';
    // Размер бокса в токенах (дефолт 20).
    size?: number;
    // Размер точки в токенах (дефолт 12).
    dot_size?: number;
    'data-point-events'?: string;
    link_state?: StateLinkInput;
}
