import type { ReactNode } from 'react';
import type { Props as ButtonProps } from '../../components/Button/Button.types';
import type { Props as FlexProps } from '../../components/Flex/Flex.types';
import type { WithRef } from '../base/with-ref';
import type { Options } from '../Navigation';
import type { CollapseSettings } from '../../components/Collapse/CollapseWrap';

/** Opening, browser-find and control ownership stay with Disclosure. */
export type CollapseOptions = Omit<CollapseSettings, 'ref' | 'onOpenChange' | 'onFound'>;

export type Heading = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

type Direction = NonNullable<FlexProps['dir']>;
type TriggerLayout = Pick<ButtonProps, 'w' | 'justify' | 'text_align'>;

export interface Config {
  readonly defaults: {
    readonly headingAs: Heading;
    readonly collapsible: boolean;
    readonly dir: Direction;
    readonly item?: Readonly<{ dir: Direction; trigger: Readonly<TriggerLayout> }>;
  };
  readonly navigation: Readonly<Options>;
}

export interface Definition extends Config {
  readonly token: symbol;
}

type DisclosureSurface = Omit<FlexProps,
  | 'defaultValue' | 'frontend' | 'dangerouslySetInnerHTML'
  | 'href' | 'target' | 'rel' | 'download' | 'new_tab' | 'nofollow' | 'noreferrer' | 'link_state'
> & {
  frontend?: Omit<NonNullable<FlexProps['frontend']>, 'collapse' | 'disclosure'>;
};

type DisclosureGroupProps = DisclosureSurface & {
  /** Defaults for each panel; an item can override individual settings. */
  collapse?: CollapseOptions;
  /** Уровень заголовка над триггером. Пункт может переопределить его. */
  headingAs?: Heading;
  /** Общий индикатор пунктов. Для отдельного пункта `null` скрывает индикатор. */
  indicator?: ReactNode;
  /** Повторное нажатие закрывает единственный открытый пункт. В multiple закрытие доступно всегда. */
  collapsible?: boolean;
};

export type SingleProps = DisclosureGroupProps & {
  multiple?: false;
  /** Открытый ключ. `null` закрывает все пункты в управляемом режиме. */
  value?: string | null;
  /** Открытый ключ в неуправляемом режиме при первом показе. */
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
};

export type MultipleProps = DisclosureGroupProps & {
  multiple: true;
  /** Открытые ключи в управляемом режиме. */
  value?: readonly string[];
  /** Открытые ключи в неуправляемом режиме при первом показе. */
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
};

export type Props = SingleProps | MultipleProps;

export type TriggerOptions = WithRef<Omit<ButtonProps,
  | 'id' | 'role' | 'type' | 'children' | 'content' | 'disabled' | 'dangerouslySetInnerHTML'
  | 'aria-expanded' | 'aria-controls' | 'aria-disabled' | 'href' | 'frontend'
>, HTMLElement> & {
  /** Содержимое кнопки раскрытия. */
  content: ReactNode;
  frontend?: Pick<NonNullable<ButtonProps['frontend']>, 'popup'>;
};

type DisclosureItemSurface = DisclosureSurface;
type DisclosurePanelOptions = WithRef<Omit<DisclosureItemSurface, 'children' | 'id' | 'role' | 'aria-labelledby'>, HTMLElement>;

export interface ItemProps extends DisclosureItemSurface {
  collapse?: CollapseOptions;
  /** Стабильный уникальный ключ пункта внутри группы. */
  value: string;
  /** Содержимое и настройки нативной кнопки раскрытия. */
  trigger: TriggerOptions;
  /** Содержимое панели. */
  children?: ReactNode;
  /** Уровень заголовка. По умолчанию используется значение группы. */
  headingAs?: Heading;
  /** Индикатор пункта. `null` скрывает общий индикатор. */
  indicator?: ReactNode;
  /** Пункт пропускается при навигации и не переключается кнопкой. */
  disabled?: boolean;
  /** Раскладка, атрибуты и ref панели. */
  panelProps?: DisclosurePanelOptions;
}
