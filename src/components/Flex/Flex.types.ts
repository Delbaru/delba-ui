import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { Options as PopupOptions } from '../../core/Popup/Popup';
import type { Options as AsyncOptions } from '../../core/Async/Async';
import type { CSSProperties } from 'react';
import type { flow } from '../../core/layout/flow';
import type { Scope as FormScope } from '#core/Form';
import type { Options as ScrollOptions } from '#core/Scroll';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';
import type { Scope as CollectionScope, Item as CollectionItem } from '#core/Collection';
import type { Controller as DisclosureController } from '#core/Disclosure';
import type {
    ComponentStateValue,
    ContainerProp,
    StateLinkInput,
} from '#core';
import type { RevealScopeProps } from '../../core/reveal/reveal';
import type { LinkPrefetchProps } from '../../hooks/useLinkPrefetch';
import type { Animate as MotionAnimate, Options as MotionOptions } from '#core/Motion';
import type { OpenAnimate } from '../../core/reveal/reveal';

export type Animate = Omit<MotionAnimate, 'appearance' | 'change'> &
    (
        | { appearance?: MotionAnimate['appearance'] | OpenAnimate; change?: never }
        | { appearance?: never; change: NonNullable<MotionAnimate['change']> }
    );

export interface Props
    extends BoxContract.Props,
        Omit<React.HTMLAttributes<HTMLElement>, 'dir' | 'href' | 'target' | 'rel' | 'download'>,
        Pick<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel' | 'download'>,
        Pick<React.FormHTMLAttributes<HTMLFormElement>, 'method'>,
        flow.Props,
        ContainerProp,
        RevealScopeProps,
        LinkPrefetchProps {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    children?: React.ReactNode;
    /** Scope named descendants without adding a DOM node. */
    frontend?: {
        popup?: PopupOptions;
        async?: AsyncOptions;
        form?: FormScope;
        collection?: CollectionScope;
        selectable?: CollectionItem;
        scroll?: ScrollOptions;
        collapse?: CollapseInput;
        disclosure?: DisclosureController;
        motion?: Omit<MotionOptions, 'animate'> & { animate?: Animate };
    };
    style?: CSSProperties;
    state?: ComponentStateValue;
    /** Добавляет state="interacting" при указателе, фокусе или открытом дочернем контроле.
     * Порталы Modal/Dropdown учитываются автоматически; без дополнительного DOM-узла. */
    track_interaction?: boolean;
    /** Активность области: указатель, фокус или открытая дочерняя Modal/Dropdown, включая порталы.
     * Fixed/sticky-панель с top=0 также реагирует на указатель у верхнего края viewport. */
    onInteractionChange?: (active: boolean) => void;
    /** Marks the nearest source for descendant animate hover transforms, including non-link cards. */
    motion_scope?: boolean;
    /** Тег узла без `href`: `header`, `nav`, `footer`… */
    as?:
        | 'div'
        | 'span'
        | 'form'
        | 'header'
        | 'nav'
        | 'footer'
        | 'main'
        | 'aside'
        | 'section'
        | 'ul'
        | 'li'
        | 'dl'
        | 'figure'
        | 'figcaption';

    /** Scroll edge fade; true selects the vertical axis. */
    scroll_fade?: boolean | 'x' | 'y';

    link_state?: StateLinkInput;
    new_tab?: boolean;
    nofollow?: boolean;
    noreferrer?: boolean;
}
