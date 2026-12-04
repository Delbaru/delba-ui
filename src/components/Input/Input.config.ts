import type { box as BoxContract } from '../../core/layout/box';

import type { WithRef } from '#core';

import {
    createLayoutClasses,
    classes as cx,
    fieldHelperPaddingLeft,
    fieldLayoutClasses,
    fieldRootLayoutClasses,
    nativeFieldLayout,
    splitBoxLayout,
    stateProps,
} from '#core';
import type { Props } from './Input.types';
import styles from './Input.module.scss';

const classes = createLayoutClasses();

interface FieldState {
    active: boolean;
    hasValue: boolean;
    readOnly: boolean;
    error?: string;
    inputType: string;
}

type AppearanceOptions = Pick<
    Props,
    | 'font'
    | 'color'
    | 'placeholder_color'
    | 'label'
    | 'label_color'
    | 'required'
    | 'className'
    | 'style'
    | 'row_class_name'
    | 'state'
    | 'disabled'
    | 'link_state'
    | 'frontend'
> &
    BoxContract.Props;

/** Resolves visual state and motion; input value and events stay with the field model. */
function appearance(props: AppearanceOptions, state: FieldState) {
    const { box } = splitBoxLayout(props);
    const layout = { ...box, color: props.color, placeholder_color: props.placeholder_color };

    return {
        helperPadding: fieldHelperPaddingLeft(layout.p, layout.pl),
        label: props.label
            ? {
                  text: props.label,
                  color: props.label_color,
                  required: props.required,
              }
            : undefined,
        root: {
            className: cx(
                styles.Input,
                ...fieldRootLayoutClasses(classes, { hide: box.hide }),
                state.inputType,
                styles[state.inputType],
                props.className,
            ),
            style: props.style,
            frontend: props.frontend,
            link_state: props.link_state,
            ...stateProps(
                props.state,
                props.disabled && 'disabled',
                state.active && 'active',
                state.error && 'error',
            ),
        },
        control: {
            'data-ui-preset-field': '',
            className: cx(...fieldLayoutClasses(classes, nativeFieldLayout(layout)), props.row_class_name),
            style: undefined,
            ...stateProps(
                props.state,
                props.disabled && 'disabled',
                state.error && 'error',
                state.active && 'active',
                state.hasValue && 'filled',
                state.readOnly && 'readonly',
            ),
        },
    };
}

/** Separates public field behavior from layout/decoration and native input attributes. */
function read(props: WithRef<Props, HTMLInputElement>) {
    const { rest } = splitBoxLayout(props);
    const {
        ref,
        type,
        value,
        defaultValue,
        error,
        id,
        disabled,
        onChange,
        onValueChange,
        onFocus,
        onBlur,
        onKeyDown,
        required,
        emptyMessage,
        validate,
        placeholder,
        seed,
        length,
        numberOptions,
        phone,
        font,
        color,
        placeholder_color,
        label,
        label_color,
        comment,
        className,
        style,
        row_class_name,
        field,
        frontend,
        slots,
        loading,
        revealable,
        showNumberControls,
        error_placement,
        nativeValidation,
        state,
        link_state,
        'data-point-events': pointEvents,
        ...inputProps
    } = rest;

    return {
        ref,
        type,
        value,
        defaultValue,
        error,
        id,
        disabled,
        onChange,
        onValueChange,
        onFocus,
        onBlur,
        onKeyDown,
        required,
        emptyMessage,
        validate,
        placeholder,
        seed,
        length,
        numberOptions,
        phoneFormat: phone,
        onInvalid: inputProps.onInvalid,
        inputProps: { ...inputProps, placeholder },
    };
}

export const inputConfig = { read, appearance };
