import type { box as BoxContract } from '../../core/layout/box';

import type { ComponentStateValue } from '#core';
import type { Style, States } from '../../core/Preset';
import type { CSSProperties, VideoHTMLAttributes } from 'react';
import type { Responsive, SizeValue, StateLinkInput } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';

type ObjectFitKey = 'contain' | 'cover' | 'fill' | 'none' | 'scale_down';
type MediaSource = string | { src: string };

/** Sources follow the desktop, mobile and tablet bands. Null inherits the wider band. */
export type SrcTuple = [MediaSource, MediaSource | null, MediaSource | null];

type VideoBaseProps = Omit<
    VideoHTMLAttributes<HTMLVideoElement>,
    'className' | 'style' | 'src' | 'width' | 'height' | 'poster'
>;

export type Animate = Pick<MotionChannels, 'appearance'> & {
    hover?: Extract<MotionChannels['hover'], { effect: 'transform' }> | false;
};

export interface Props
    extends BoxContract.Props, VideoBaseProps {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: Animate };
    };
    preset?: Style<Props>;
    states?: States<Props>;
    state?: ComponentStateValue;
    /** Additional wrapper class and styles. */
    className?: string;
    style?: CSSProperties;
    /** Pointer-event scope marker for composed media. */
    'data-point-events'?: string;

    /** Native media URL or sources selected per responsive band after hydration. */
    src?: MediaSource | SrcTuple;
    /** Preview URL before playback, with the same responsive options as src. */
    poster?: MediaSource | SrcTuple;

    /** Explicit wrapper dimensions override w and h. */
    root_w?: Responsive<SizeValue>;
    root_h?: Responsive<SizeValue>;
    /** Wrapper aspect ratio on each responsive band. */
    ratio?: Responsive<string>;
    /** How the video fits its frame. */
    object_fit?: Responsive<ObjectFitKey>;
    object_position?: Responsive<string>;

    /** Appearance and hover motion apply to the existing wrapper. */

    /** Connect wrapper interaction to the shared link-state scope. */
    link_state?: StateLinkInput;
    /** Show an accessible play overlay while paused. Defaults to false. */
    show_play_button?: boolean;
}
