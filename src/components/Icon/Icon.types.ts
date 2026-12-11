import type { box as BoxContract } from '../../core/layout/box';
import type { Style, States } from '../../core/Preset/Preset.types';

import type React from 'react';
import type { CSSProperties, DOMAttributes, SVGProps } from 'react';
import type {
    ComponentStateValue,
    Responsive,
    SizeValue,
    StateLinkInput,
} from '#core';
import type * as motion from '#core/Motion';
import type { Tooltip } from '../../core/Popup/Popup';
import type * as collapse from '../../core/Collapse/Collapse';
import type { Component, Source } from './svg';
import type { IconChangeAnimate } from './swap';
import type { HoverTransformOptions } from '../../core/base/hover-motion';

// `r` у SVG — радиус окружности; у Icon это радиус коробки (кортежем), поэтому родной убран.
type IconBaseSvgProps = Omit<
    SVGProps<SVGSVGElement>,
    'width' | 'height' | 'color' | 'rotate' | 'strokeWidth' | 'r' | keyof DOMAttributes<Element>
> & Omit<DOMAttributes<Element>, 'onFocus' | 'onBlur'>;
export interface SlideHover {
    effect: 'slide';
    /** Direction in which the current glyph leaves; the next enters from the opposite side. */
    direction?: 'up' | 'down' | 'left' | 'right' | 'up_left' | 'up_right' | 'down_left' | 'down_right';
    source?: HoverTransformOptions['source'];
    duration?: HoverTransformOptions['duration'];
}

export type Animate = motion.Channels<{ change: IconChangeAnimate; hover: SlideHover }>;

type IconRootSizeProps = {
    root_w?: Responsive<SizeValue>;
    root_min_w?: Responsive<SizeValue>;
    root_max_w?: Responsive<SizeValue>;
    root_h?: Responsive<SizeValue>;
    root_min_h?: Responsive<SizeValue>;
    root_max_h?: Responsive<SizeValue>;
};

type IconRootStyleProps = {
    root_r?: Responsive<number>;
    root_tlr?: Responsive<number>;
    root_trr?: Responsive<number>;
    root_brr?: Responsive<number>;
    root_blr?: Responsive<number>;
    root_bg?: Responsive<string>;
    root_class_name?: string;
};

export interface Props
    extends Omit<IconBaseSvgProps, keyof BoxContract.Props>,
        BoxContract.Props,
        IconRootSizeProps,
        IconRootStyleProps {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    /** Focus callbacks receive the actual focusable Icon element, which may be its anchor. */
    onFocus?: React.FocusEventHandler<Element>;
    onBlur?: React.FocusEventHandler<Element>;
    'data-point-events'?: string;
    // URL иконки или импортированный SVG-компонент
    // Пример: src="https://example.com/icon.svg"
    // Пример: src={ArrowIcon}
    src?: string | Component;

    /** Project glyph resolved synchronously by the shared SSR registry. */
    name?: string;

    // Hover glyph: explicit URL, SVG component or a registered named source.
    // Примеры:
    // hover="actions/favourite-filled.svg"
    // hover="/icons/actions/favourite-filled.svg"
    // hover={FavouriteHoverIcon}
    // hover={{ src: '/icons/actions/favourite-filled.svg' }}
    // hover={{ name: 'actions/favourite-filled' }}
    hover?: string | Component | Source;

    // Или готовый SVG компонент (результат импорта через SVGR из src/assets/icons)
    // Пример: import ArrowIcon from '@/assets/icons/arrow-right.svg';
    component?: Component;

    /** Если задан — иконка оборачивается в <a> */
    href?: string;
    target?: React.HTMLAttributeAnchorTarget;
    rel?: string;

    style?: CSSProperties;

    // rotation (in degrees). Example: rotate={-135} or rotate={[-135, null, null]}
    rotate?: Responsive<number | string>;
    /** Reflects glyphs vertically, composed with rotation and motion. */
    flip_y?: boolean;

    // layout props (tokens)

    // simple style overrides (single value)
    color?: string;
    fill?: string;
    stroke?: string;
    stroke_width?: Responsive<number | string>;
    state?: ComponentStateValue;
    /** Tooltip anchored to the link, frame, hover stack or inline SVG in that order. */
    frontend?: {
        popup?: Tooltip;
        motion?: Omit<motion.Options, 'animate'> & { animate?: Animate };
        /** Collapses the inline slot, by width unless explicitly overridden. */
        collapse?: collapse.Input;
    };

    link_state?: StateLinkInput;

}
