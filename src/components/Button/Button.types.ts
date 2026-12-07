import type { box as BoxContract } from '../../core/layout/box';
import type React from 'react';

import type { flow } from '../../core/layout/flow';
import type { TextRole, TextVariantName } from '../../core/base/typography';
import type { Style, States } from '../../core/Preset';
import type { ComponentStateValue, StateLinkInput } from '#core';
import type { LinkPrefetchProps } from '../../hooks/useLinkPrefetch';
import type { Animate as MotionAnimate, Options as MotionOptions } from '#core/Motion';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';
import type { Options as PopupOptions } from '../../core/Popup/Popup';
import type { Binding as ActionBinding } from '../../hooks/useActionInvocation';

export type Animate = Omit<MotionAnimate, 'change'>;

export interface Props
    extends BoxContract.Props,
        Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'dir'>,
        Pick<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel' | 'download'>,
        Pick<flow.Props, 'dir' | 'gap' | 'justify' | 'align'>,
        LinkPrefetchProps {
    preset?: Style<Props>;
    states?: States<Props>;
    frontend?: {
        action?: ActionBinding;
        popup?: PopupOptions;
        motion?: Omit<MotionOptions, 'animate'> & { animate?: Animate };
        collapse?: CollapseInput;
    };
    new_tab?: boolean;
    nofollow?: boolean;
    noreferrer?: boolean;
    font?: TextRole | TextVariantName;
    color?: string;
    /** Persistent selection, distinct from transient pointer press. */
    active?: boolean;
    state?: ComponentStateValue;
    link_state?: StateLinkInput;
}
