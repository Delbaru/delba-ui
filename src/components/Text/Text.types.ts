import type { box as BoxContract } from '../../core/layout/box';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { ComponentStateValue, Responsive, StateLinkInput } from '#core';
import type { RootProps as InteractiveRootProps } from '#core/Element';
import type { Options as SurfaceMotionOptions } from '#core/Motion';
import type { Options as PopupOptions } from '../../core/Popup/Popup';
import type { TextRole, TextVariantName } from '../../core/base/typography';
import type { TextAnimate } from './animations/types';
import type { TextFormat } from './formatContent';

/**
 * Вариант проекта (`UiTypography`), служебная роль кита или 'inherit' — не навязывать типографику:
 * для Text внутри Text (цветные куски чужого заголовка).
 */
type VariantKey = TextVariantName | TextRole | 'inherit';

export interface Props
    extends BoxContract.Props, Omit<React.HTMLAttributes<HTMLElement>, 'color'>,
        Pick<InteractiveRootProps, 'href' | 'target' | 'rel' | 'download' | 'prefetch'> {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    children?: React.ReactNode;
    style?: CSSProperties;
    format?: Responsive<TextFormat>;
    /** Text-only hosts receive the final text as a string. Hosts that admit spans can animate the content. */

    /** Popup attached to the text host. */
    frontend?: {
        popup?: PopupOptions;
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: TextAnimate };
        collapse?: CollapseInput;
    };
    required?: boolean;

    new_tab?: boolean;
    nofollow?: boolean;
    noreferrer?: boolean;

    as?: keyof React.JSX.IntrinsicElements;
    /** Machine-readable date when rendered as time. */
    dateTime?: React.TimeHTMLAttributes<HTMLTimeElement>['dateTime'];
    /** Associates Text rendered as a label with its native form control. */
    htmlFor?: React.LabelHTMLAttributes<HTMLLabelElement>['htmlFor'];
    font?: Responsive<VariantKey>;
    /** Сворачивание текста с сохранением содержимого до конца анимации закрытия. Для блочного текста. */

    color?: string;
    rows?: Responsive<number>;
    ellipsis?: boolean;

    state?: ComponentStateValue;

    link_state?: StateLinkInput;
}
