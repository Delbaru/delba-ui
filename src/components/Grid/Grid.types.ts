import type { box as BoxContract } from '../../core/layout/box';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { flow, GapProps, JUSTIFY_ITEMS, ALIGN_CONTENT, AUTO_FLOW } from '../../core/layout/flow';
import type { ContainerProp, Responsive, StateLinkInput } from '#core';
import type { RevealScopeProps } from '../../core/reveal/reveal';
import type { Channels as MotionChannels, Options as MotionOptions } from '#core/Motion';
import type { MotionTime } from '../../core/base/timing';
import type { MotionDistance } from '../../core/base/distance';
import type { Layout } from './GridItem';

export type Track =
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9
    | 10
    | 11
    | 12
    | 13
    | 14
    | 15
    | 16
    | 17
    | 18
    | 19
    | 20
    | 21
    | 22
    | 23
    | 24
    | 25
    | 26
    | 27
    | 28
    | 29
    | 30
    | 31
    | 32
    | 33
    | 34
    | 35
    | 36
    | 37
    | 38
    | 39
    | 40
    | 41
    | 42
    | 43
    | 44
    | 45
    | 46
    | 47
    | 48
    | 49
    | 50
    | 51
    | 52;

export interface Props
    extends BoxContract.Props,
        React.HTMLAttributes<HTMLDivElement>,
        GapProps,
        ContainerProp,
        RevealScopeProps {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    frontend?: {
        motion?: Omit<MotionOptions, 'animate'> & { animate?: MotionChannels<{ change: LayoutAnimate }> };
        collapse?: CollapseInput;
    };
    children?: React.ReactNode;

    columns?: Responsive<Track>;
    rows?: Responsive<Track>;
    justify_items?: Responsive<keyof typeof JUSTIFY_ITEMS>;
    align?: flow.Props['align'];
    align_content?: Responsive<keyof typeof ALIGN_CONTENT>;
    auto_flow?: Responsive<keyof typeof AUTO_FLOW>;

    areas?: string[];
    items?: Array<Layout>;
    renderItem?: (item: Layout, index: number) => React.ReactNode;

    link_state?: StateLinkInput;
}

export interface LayoutAnimate {
    /** Сохраняет DOM оставшихся элементов, а вход и выход запускает для изменившихся. */
    effect: 'layout';
    /** Длительность входа, выхода и перемещения. */
    duration?: MotionTime;
    /** Сдвиг при входе и выходе. Перемещение вычисляется из геометрии. */
    distance?: MotionDistance;
    /** Интервал появления новых элементов. */
    stagger?: MotionTime;
}
