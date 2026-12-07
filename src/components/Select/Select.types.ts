import type { box as BoxContract } from '../../core/layout/box';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';

import type { TextRole, TextVariantName } from '../../core/base/typography';
import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type { ComponentStateValue, StateLinkInput, Responsive } from '#core';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';
import type { PanelOptions as DropdownPanelOptions } from '../Dropdown';
import type { SelectItem } from './options';
import type { SelectRenderValuePayload } from './useSelect';
import type { ScrollbarOptions } from '../ScrollArea/scrollbar';
type VariantKey = 'primary' | 'primaryFill' | 'secondary';
type SizeKey = 'default' | 'fullWidth';
/** Controlled query; async requests, cancellation and option filtering belong to the caller. */
export interface SearchProps {
    value: string;
    onChange(value: string): void;
    placeholder?: string;
}
/** Пропсы Select без значения. Обёртке: `BaseProps<T> & ValueProps<T>`, а не `extends Props`. */
export interface BaseProps<T extends string = string>
    extends BoxContract.Props, Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'dir' | 'rel'> {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
        collapse?: CollapseInput;
    };
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<BaseProps<T>>;
    states?: States<BaseProps<T>>;
    /** Motion channels for the field frame. Use panel.animate for the option list. */

    className?: string;

    /** Сворачивает всё поле вместе с подписью и ошибкой; не управляет списком вариантов. */

    /** Класс на САМ триггер (внутренний .Select — тот, что несёт фон/рамку), а не на обёртку
     *  с label/comment, куда садится className. Нужен скин-обёрткам (SharedSelect), которые
     *  красят поле осями из components/system/_axes.scss: без этого класс-ось приземлился бы
     *  на обёртку и покрасил бы заодно подпись. */
    field_class_name?: string;

    style?: CSSProperties;

    options: readonly SelectItem<T>[];
    /** Editable main field with shared dropdown options. Keeps typing available while async options load. */
    search?: SearchProps;
    /** Имя поля в FormData. При multiple каждое выбранное значение отправляется отдельной записью. */
    name?: string;
    /** ID формы, когда Select расположен вне её DOM-поддерева. */
    form?: string;

    /** Close after committing an option. Defaults to true for single, false for multiple. */
    closeOnSelect?: boolean;

    /** Показывать уже выбранные значения в dropdown. */
    showSelected?: boolean;

    /**
     * Полностью кастомный рендер выбранного значения.
     * Удобно для multiple или сложной верстки в trigger.
     */
    renderValue?: (payload: SelectRenderValuePayload<T>) => React.ReactNode;

    placeholder?: string;
    placeholder_color?: string;
    /** Keep the same selection behavior without the decorative dropdown chevron. */
    hideChevron?: boolean;

    loading?: boolean;
    label?: string;
    label_color?: string;
    comment?: string;

    variant?: Responsive<VariantKey>;
    size?: Responsive<SizeKey>;

    /** Named theme typography for the actual field surface. */
    font?: TextRole | TextVariantName;
    color?: string;

    error?: string;

    disabled?: boolean;
    required?: boolean;
    emptyMessage?: string;
    visibleOptions?: number;
    /** Native option-list scrollbar; uses the shared scrollbar policy. */
    scrollbar?: ScrollbarOptions;

    /** Оформление и движение списка через общий API панели Dropdown; состоянием управляет Select. */
    panel?: Pick<DropdownPanelOptions,
        'frontend' | 'offset' | 'r' | 'side' | 'min_w' | 'max_w' | 'matchTriggerWidth'>;

    state?: ComponentStateValue;

    link_state?: StateLinkInput;

    id?: string;
    'aria-label'?: string;
    'data-point-events'?: string;
}

/**
 * Значение по ветке `multiple`: одиночный выбор — `T | null`, множественный — `T[]`.
 * `defaultValue` не участвует в выводе `T`: литерал `['ru']` иначе сузил бы тип опций до `'ru'`.
 */
export type ValueProps<T extends string = string> =
    | {
          multiple?: false;
          value?: T | null;
          defaultValue?: NoInfer<T> | null;
          onChange?: (value: T | null) => void;
          validate?: (value: T | null) => string | undefined;
      }
    | {
          multiple: true;
          value?: T[];
          defaultValue?: NoInfer<T>[];
          onChange?: (value: T[]) => void;
          validate?: (value: T[]) => string | undefined;
      };

export type Props<T extends string = string> = BaseProps<T> & ValueProps<T>;
