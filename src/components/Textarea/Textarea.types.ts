import type { box as BoxContract } from '../../core/layout/box';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';
import type {
    ComponentStateValue,
    FieldValueChangeHandler,
    Responsive,
    StateLinkInput,
} from '#core';
import type { Channels as MotionChannels, Options as MotionOptions } from '#core/Motion';
import type { TextRole, TextVariantName } from '../../core/base/typography';

export interface Props
    extends BoxContract.Props,
        Omit<
            React.TextareaHTMLAttributes<HTMLTextAreaElement>,
            | 'color'
            | 'placeholder'
            | 'width'
            | 'minWidth'
            | 'maxWidth'
            | 'height'
            | 'minHeight'
            | 'maxHeight'
        > {
    /** Native visual defaults; explicit props override each preset field. */
    preset?: Style<Props>;
    states?: States<Props>;
    /** Motion channels for the field frame. */
    frontend?: { motion?: Omit<MotionOptions, 'animate'> & { animate?: MotionChannels }; collapse?: CollapseInput };
    style?: CSSProperties;
    /** Оформление нативного textarea; style корня относится ко всему полю. */
    field?: { className?: string; style?: CSSProperties };
    /** Настоящее событие ввода нативного textarea. */
    onChange?: React.ChangeEventHandler<HTMLTextAreaElement>;
    /** Значение модели после ввода или восстановления seed. */
    onValueChange?: FieldValueChangeHandler<HTMLTextAreaElement>;

    /** Theme typography for the actual field, inherited by the textarea. */
    font?: TextRole | TextVariantName;
    color?: string;

    placeholder?: string;
    placeholder_color?: string;

    seed?: string;

    loading?: boolean;
    label?: string;
    label_color?: string;
    comment?: string;

    /** Grow to content, keeping rows as the initial height and a 40vh cap. */
    auto_grow?: boolean;
    /** Continue a list on plain Enter; returning null keeps native editing. */
    autoContinue?: (value: string, caret: number) => { value: string; caret: number } | null;
    /** Optional composition content inside the field frame. */
    slots?: { attachments?: React.ReactNode; actions?: React.ReactNode };
    /** Native field and actions flow; column is the default. */
    layout?: 'column' | 'row';
    /** Space between the editable value, attachments and actions. */
    gap?: Responsive<number>;
    rows?: number;
    length?: { min?: number; max?: number };
    show_count?: boolean;

    count_placement?: 'inside' | 'below';

    error?: string;
    error_placement?: 'inside' | 'below';

    state?: ComponentStateValue;

    required?: boolean;
    emptyMessage?: string;
    validate?: (value: string) => string | undefined;

    link_state?: StateLinkInput;
    'data-point-events'?: string;

    /** Класс на САМО поле (внутренний .Textarea — тот, что несёт фон/рамку), а не на обёртку
     *  с label/comment, куда садится className. Нужен скин-обёрткам (SharedTextarea), которые
     *  красят поле осями из components/system/_axes.scss: без этого класс-ось приземлился бы
     *  на обёртку и покрасил бы заодно подпись. */
    field_class_name?: string;
}
