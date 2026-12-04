import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type { ComponentStateValue } from '#core';
import type { ReactNode } from 'react';
import type { Props as TooltipBubbleProps } from '../../hooks/useTooltip';

export interface Props extends BoxContract.Props, TooltipBubbleProps {
    color?: string;
    preset?: Style<Props>;
    states?: States<Props>;
    state?: ComponentStateValue;
    /** Inline host for tooltip bubbles rendered by inline controls. Default div. */
    as?: 'div' | 'span';
    children: ReactNode;
    className?: string;
    /** id всплывашки для связи с триггером через aria-describedby. */
    id?: string;
    /** Встроенная тёмная плашка. Выключается, если контент рисует свою поверхность. */
    surface?: boolean;
}
