import type { box as BoxContract } from '../../core/layout/box';
import type { Input as CollapseInput } from '../../core/Collapse/Collapse';

import type { Style, States } from '../../core/Preset';
import type React from 'react';
import type { CSSProperties } from 'react';

import type {
    ComponentStateValue,
    FieldValueChangeHandler,
    StateLinkInput,
} from '#core';
import type { TextRole, TextVariantName } from '../../core/base/typography';
import type { Channels as MotionChannels, Options as MotionOptions } from '#core/Motion';
import type { Format as PhoneFormat } from '../../core/fields/phone';

type FontKey = TextVariantName | TextRole;

export interface Props
    extends BoxContract.Props,
        Omit<
            React.InputHTMLAttributes<HTMLInputElement>,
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
    /** Настоящее событие ввода; target.value содержит текст нативного поля, до форматирования. */
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    /** Значение модели после маски, seed, шага числа или выбора даты. */
    onValueChange?: FieldValueChangeHandler<HTMLInputElement>;

    /** Типографика поля (--font-*). Не задана — наследуется от владельца. */
    font?: FontKey;

    color?: string;

    placeholder?: string;
    placeholder_color?: string;
    /** Значение-подсказка: очищается по фокусу и возвращается при уходе из пустого поля. */
    seed?: string;
    label?: string;
    label_color?: string;
    comment?: string;
    showNumberControls?: boolean;
    numberOptions?: number[];
    /** Кнопка показа пароля. По умолчанию выключена. */
    revealable?: boolean;
    /** Скелетон вместо значения; оболочка и подпись остаются на месте. */
    loading?: boolean;

    length?: { min?: number; max?: number };
    /** Формат type='tel': код страны, длина и группы цифр. По умолчанию +7. */
    phone?: PhoneFormat;
    /** Содержимое по краям строки поля; ref и события остаются у самого input. */
    slots?: { start?: React.ReactNode; end?: React.ReactNode };
    type?: React.HTMLInputTypeAttribute;

    error?: string;

    state?: ComponentStateValue;

    /** Класс строки с фоном и рамкой; className относится ко всей оболочке. */
    row_class_name?: string;
    /** Оформление нативного input; className/style корня по-прежнему относятся ко всему полю. */
    field?: { className?: string; style?: CSSProperties };
    /** Сохранить нативный required для форм с браузерной валидацией. По умолчанию обязательность проверяет кит. */
    nativeValidation?: boolean;

    required?: boolean;
    emptyMessage?: string;
    validate?: (value: string) => string | undefined;
    /** Ошибка внутри значения или под полем. По умолчанию inside; для телефона — below. */
    error_placement?: 'inside' | 'below';

    link_state?: StateLinkInput;
    'data-point-events'?: string;
}
