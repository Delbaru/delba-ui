import type { box as BoxContract } from '../../core/layout/box';

import type { ComponentStateValue } from '#core';
import type { Style, States } from '../../core/Preset';
import type { CSSProperties, HTMLAttributes } from 'react';
import type { StateLinkInput, Responsive } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';
import type { Options as PopupOptions } from '../../core/Popup/Popup';
import type { RevealScopeProps } from '../../core/reveal/reveal';
import type { MotionTime } from '../../core/base/timing';
import type { LexicalDocument } from './types';

/** Rich HTML sequence, selected by a content change rather than viewport appearance. */
export interface ChangeAnimate {
    when?: never;
    effect: 'text_slide' | 'text_clip';
    steps: string[];
    current_step: number;
    duration?: MotionTime;
    line_height?: string;
    clip_height?: string;
}

export type Animate = MotionChannels<{ change: ChangeAnimate }>;

/** `plain` — без типографики варианта: блоки наследуют шрифт окружения, роль (`role-*`) по-прежнему красит блок. */
export type Variant =
    | 'default'
    | 'plain'
    | 'style-1'
    | 'style-2'
    | 'style-3'
    | 'style-4'
    | 'style-5';

export interface Props
    extends BoxContract.Props, Omit<HTMLAttributes<HTMLDivElement>, 'color' | 'content'>,
        RevealScopeProps {
    preset?: Style<Props>;
    states?: States<Props>;
    state?: ComponentStateValue;
    /** Безопасная HTML-строка либо документ Lexical с проверяемыми узлами. */
    content?: string | LexicalDocument | null;
    /** Typography preset on desktop, mobile and tablet; defaults to default. */
    variant?: Responsive<Variant>;
    /** Appearance and hover/idle on the host, and optional rich HTML sequence changes. */

    /** Popup attached to the rich text host. */
    frontend?: {
        popup?: PopupOptions;
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: Animate };
    };
    /** Plain-text preview clamped to this many rows. */
    rows?: Responsive<number>;
    /** Single-line plain-text preview when rows is absent. */
    ellipsis?: boolean;

    /** Text color token or CSS color. */
    color?: string;
    /** Additional classes on the stable root. */
    className?: string;
    /** Inline root overrides. */
    style?: CSSProperties;

    /** Inline links are active by default; `text` keeps link content without nested anchors. */
    links?: 'active' | 'text';
    /** Link interaction state shared with composed descendants. */
    link_state?: StateLinkInput;
}
