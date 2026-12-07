import type { box as BoxContract } from '../../../core/layout/box';
import type { flow } from '../../../core/layout/flow';

import type { Style, States } from '../../../core/Preset';
import type React from 'react';
import type { Responsive } from '#core';
import type { Channels as MotionChannels, Options as MotionOptions } from '#core/Motion';
import type { Track } from '../Grid.types';

export interface Props
    extends BoxContract.Props,
        Omit<React.HTMLAttributes<HTMLDivElement>, 'dir'>,
        flow.Props {
    preset?: Style<Props>;
    states?: States<Props>;
    frontend?: { motion?: Omit<MotionOptions, 'animate'> & { animate?: MotionChannels } };
    children?: React.ReactNode;

    area?: string;

    col_span?: Responsive<Track>;
    row_span?: Responsive<Track>;

    col_start?: Responsive<Track>;
    col_end?: Responsive<Track>;
    row_start?: Responsive<Track>;
    row_end?: Responsive<Track>;

}

export interface Layout extends Pick<Props,
    | 'area' | 'col_span' | 'row_span' | 'col_start' | 'col_end' | 'row_start' | 'row_end'
    | 'h' | 'w' | 'min_h' | 'min_w' | 'max_h' | 'max_w' | 'grow' | 'align_self' | 'ratio'
    | 'justify' | 'align' | 'className' | 'style'
> {
    key?: React.Key;
}
