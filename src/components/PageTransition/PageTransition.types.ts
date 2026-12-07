import type { ReactNode } from 'react';
import type { Channels as MotionChannels } from '#core/Motion';
import type { MotionTime } from '../../core/base/timing';
import type { MotionDistance } from '../../core/base/distance';

export type Animate = {
    effect: 'fade' | 'up';
    duration?: MotionTime;
    distance?: MotionDistance;
};

export type Props = {
    children: ReactNode;
    /** Router pathname; query and hash updates keep the current page still. */
    location: string;
    /** A unique snapshot name when several boundaries are mounted. */
    name?: string;
    /** Native snapshot effect applied when the location changes. */
    frontend: {
        motion: { animate: Required<Pick<MotionChannels<{ change: Animate }>, 'change'>> };
    };
};
