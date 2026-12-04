import type { box as BoxContract } from '../../core/layout/box';

import type { Style, States } from '../../core/Preset';
import type { ComponentStateValue } from '#core';
import type { CSSProperties, MouseEventHandler, ReactElement } from 'react';
import type {
    LayoutSpaceProps,
    Responsive,
    SpaceValue,
    StateLinkInput,
} from '#core';
import type { OpenChannels as OpenMotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';
import type { ScrollbarOptions } from '../ScrollArea/scrollbar';
type PresetKey = 'default' | 'fullWidth';

export interface CloseOptions {
    /** Declarative dialogs close when this viewport breakpoint becomes active. */
    breakpoint?: 'desktop' | 'below' | 'mobile' | 'tablet';
    /** Close on an overlay click. Defaults to true. */
    overlay?: boolean;
    /** Close on Escape unless a nested control already consumed it. Defaults to true. */
    escape?: boolean;
    /** Keyboard events in this external scope remain owned by that scope. */
    ignoreWithin?: string;
}

export interface ScrollOptions extends LayoutSpaceProps {
    /** Block flow by default; column lets a workspace compose fixed header/footer and its own viewport. */
    layout?: 'block' | 'column';
    /** A workspace may own its scrolling inside the content. */
    overflow?: 'auto' | 'hidden';
    /** Native scrollbar appearance, shared with ScrollArea. Does not add a scroll container. */
    scrollbar?: ScrollbarOptions;
    /** Reserve the legacy scrollbar padding. Set false for a panel with its own padding. */
    gutter?: boolean;
}

export interface TriggerProps {
    onClick?: MouseEventHandler<HTMLElement>;
    disabled?: boolean;
    'aria-disabled'?: boolean | 'true' | 'false';
    'aria-expanded'?: boolean;
    'aria-controls'?: string;
    'aria-haspopup'?: 'dialog';
}

export interface SurfaceProps
    extends BoxContract.Props {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: OpenMotionChannels };
    };
    /** Dialog surface motion. An open appearance follows the modal stack. */

    /** Optional header selector and viewport margin in CSS pixels for window dragging. */
    drag?: { handle: string; margin?: number };
    id?: string;
    children?: React.ReactNode | ((close: () => void) => React.ReactNode);
    /** Dialog controls outside the scrolling content; remain inside its focus boundary. */
    controls?: React.ReactNode;
    className?: string;
    root_class_name?: string;
    overlay_class_name?: string;
    style?: CSSProperties;
    state?: ComponentStateValue;
    root_style?: CSSProperties;
    overlay_style?: CSSProperties;

    /** Геометрия панели. Проектные наборы оформления задаются компонентом потребителя. */
    layout?: Responsive<PresetKey>;
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<SurfaceProps>;
    states?: States<SurfaceProps>;

    closeOnOverlayClick?: boolean;
    /** Dismissal rules; grouped settings take precedence over the legacy overlay flag. */
    closeOn?: CloseOptions;
    /** Padding of the sole scroll container inside the panel. */
    scroll?: ScrollOptions;

    /** Снять клип с панели для содержимого, которое должно выступать за её границы.
     *  Выпадающий список Select использует портал и этой настройки не требует. Платой — нет своей
     *  прокрутки: длинное содержимое тогда ограничивает и прокручивает вызывающий. */
    overflow_visible?: boolean;

    root_p?: LayoutSpaceProps['p'];
    root_pt?: Responsive<SpaceValue>;
    root_pr?: Responsive<SpaceValue>;
    root_pb?: Responsive<SpaceValue>;
    root_pl?: Responsive<SpaceValue>;
    root_m?: LayoutSpaceProps['m'];
    root_mt?: Responsive<SpaceValue>;
    root_mr?: Responsive<SpaceValue>;
    root_mb?: Responsive<SpaceValue>;
    root_ml?: Responsive<SpaceValue>;

    align?: Responsive<
        'stretch' | 'center' | 'flex_start' | 'flex_end' | 'start' | 'end' | 'baseline'
    >;
    justify?: Responsive<
        'start' | 'end' | 'center' | 'space_between' | 'space_around' | 'space_evenly'
    >;

    color?: string;

    'aria-label'?: string;
    'aria-labelledby'?: string;
    'data-point-events'?: string;

    link_state?: StateLinkInput;
}

export type Props = SurfaceProps & {
    /** Temporarily hide and deactivate an open declarative dialog without unmounting its editor.
     * Requested open state remains owned by the caller; closing still disposes the content.
     */
    suspended?: boolean;
    /** Inherit a paused parent dialog by default. Independent navigation decisions
     * may opt out; this never overrides this dialog's own suspended flag.
     */
    inheritSuspension?: boolean;
    /** Declarative opener. Its click handler runs first and can cancel opening. */
    trigger?: ReactElement<TriggerProps>;
} & (
        | {
              /** Controlled opening, owned by the caller. */
              open: boolean;
              /** Request to change the controlled opening. */
              onOpenChange: (open: boolean) => void;
              defaultOpen?: never;
          }
        | {
              open?: undefined;
              /** Initial opening in uncontrolled declarative mode. */
              defaultOpen?: boolean;
              /** Notification when uncontrolled opening changes. */
              onOpenChange?: (open: boolean) => void;
          }
    );
