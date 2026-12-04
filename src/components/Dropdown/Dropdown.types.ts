import type { MouseEventHandler, ReactElement, ReactNode, RefObject } from 'react';
import type { ComponentStateValue } from '#core';
import type { FloatingDismissReason } from '../../hooks/useFloatingSurface';
import type { FloatingStrategy, FloatingPlacement } from '../../hooks/useAnchoredFloating';
import type { OpenChannels as OpenMotionChannels } from '#core/Motion';
import type { Options as SurfaceMotionOptions } from '#core/Motion';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';
import type { Props as FlexProps } from '../Flex';

export interface TriggerProps {
  onClick?: MouseEventHandler<HTMLElement>;
  disabled?: boolean;
  'aria-disabled'?: boolean | 'true' | 'false';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
}

type DropdownSurfaceProps = Omit<FlexProps, 'as' | 'href' | 'target' | 'rel' | 'download' | 'children' | 'frontend'>;

export interface PanelOptions extends DropdownSurfaceProps {
  /** Owning surface for the portal and fixed placement bounds; defaults to modal/document context. */
  boundaryRef?: RefObject<HTMLElement | null>;
  /** Defaults to a fast open/close appearance. Explicit effects replace it; non-open effects use collapse. */
  frontend?: {
    motion?: NonNullable<FlexProps['frontend']>['motion'];
    collapse?: CollapseInput;
  };
  /** Geometry anchor; keyboard focus and trigger semantics remain attached to trigger. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Minimum distance from viewport edges in native pixels. Default 8. */
  viewportPadding?: number;
  /** Portal coordinates; document follows page scroll, fixed stays within the viewport. Default document. */
  strategy?: FloatingStrategy;
  /** DOM data-атрибуты поверхности панели, включая проектные маркеры портала. */
  [attribute: `data-${string}`]: string | number | boolean | undefined;
  /** Край триггера, к которому прижата панель. */
  side?: 'start' | 'center' | 'end';
  /** Preferred edge of a portalled panel; the existing geometry engine may flip it. */
  placement?: FloatingPlacement;
  /** Зазор от триггера в дизайн-единицах. */
  offset?: number;
  /** Вынести панель из обрезающего контейнера в слой страницы или активной Modal. */
  portal?: boolean;
  /** Растянуть панель по ширине триггера. */
  matchTriggerWidth?: boolean;
  /** Сохранять закрытое содержимое в DOM; false удаляет его после анимации закрытия. */
  keepMounted?: boolean;
  /** CSS-переменные оформления, которые нужно перенести из корня в портал. */
  inheritVariables?: readonly `--${string}`[];
  /** Настройки общего collapse; открытие определяется состоянием Dropdown. */
}

export interface BackdropOptions extends Pick<FlexProps, 'bg' | 'className' | 'style'> {
  /** Shared enter/exit effect. Defaults to a fast fade. */
  frontend?: { motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: OpenMotionChannels } };
}

interface DropdownBaseProps extends DropdownSurfaceProps {
  frontend?: { motion?: NonNullable<FlexProps['frontend']>['motion']; collapse?: CollapseInput };
  /** Dismissal rules. Outside pointer dismissal remains enabled; blur and Escape default true. */
  closeOn?: { blur?: boolean; escape?: boolean };
  /** Logical focus regions belonging to an externally anchored control. */
  focusRegions?: readonly RefObject<HTMLElement | null>[];
  /** Menu navigation or content-owned keyboard behavior. Default menu. */
  keyboard?: 'menu' | 'content';
  /** Focus an edge when opening a controlled context menu; omitted preserves current focus. */
  initialFocus?: 'first' | 'last';
  /** Keep pointer actions from moving focus out of the owning field. */
  preserveFocus?: boolean;
  /** Restore focus after a confirmed close. Defaults to the trigger/anchor. */
  returnFocus?: RefObject<HTMLElement | null> | false;
  /** Painted surface ref, for keyboard entry from an external field. */
  surfaceRef?: RefObject<HTMLElement | null>;
  /** Закрывающий клик не активирует содержимое страницы под панелью. */
  blockOutsideClick?: boolean;

  /** Содержимое панели; функция получает команду закрытия. */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** Размещение, оформление и раскрытие выпадающей панели. */
  panel?: PanelOptions;
  /** Optional non-focusable scrim; uses the same portal and outside-dismiss owner as the panel. */
  backdrop?: BackdropOptions;
  /** Состояния оформления корня и его портальной области. */
  state?: ComponentStateValue;
}

export type ChangeReason = FloatingDismissReason | 'trigger' | 'content' | 'disabled';

type DropdownAnchor =
  | {
      /** Clickable opener; its handler can cancel toggling. */ trigger: ReactElement<TriggerProps>;
      anchorRef?: never;
      point?: never;
    }
  | {
      /** External geometry anchor; this variant creates no trigger or root wrapper. */ anchorRef: RefObject<HTMLElement | null>;
      trigger?: never;
      point?: never;
    }
  | {
      /** Viewport point; target supplies the real document, modal and return-focus context. Null is closed. */
      point: { x: number; y: number; target?: HTMLElement } | null;
      trigger?: never;
      anchorRef?: never;
    };

export type Props = DropdownBaseProps &
  DropdownAnchor &
  (
    | {
        /** Управляемое открытие: единственный владелец — вызывающий компонент. */
        open: boolean;
        /** Запрос изменить открытие; Dropdown не хранит его вторую копию. */
        onOpenChange: (open: boolean, reason: ChangeReason) => void;
        defaultOpen?: never;
      }
    | {
        open?: undefined;
        /** Начальное открытие в неуправляемом режиме. */
        defaultOpen?: boolean;
        /** Уведомление об открытии и закрытии в неуправляемом режиме. */
        onOpenChange?: (open: boolean, reason: ChangeReason) => void;
      }
  );
