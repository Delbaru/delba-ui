'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useMemo } from 'react';
import {
    createLayoutClasses,
    classes as cx,
    fieldHelperPaddingLeft,
    fieldLayoutClasses,
    fieldRootLayoutClasses,
    nativeFieldLayout,
    splitBoxLayout,
    stateProps,
    type WithRef,
} from '#core';
import { useFormField } from '#core/Form';
import { useField, useFieldFeedback } from '../Field';
import { useTextareaEditing } from './useTextareaEditing';
import { textareaConfig } from './Textarea.config';
import type { Props } from './Textarea.types';
import styles from './Textarea.module.scss';

const classes = createLayoutClasses();

export function useTextarea(rawInput: WithRef<Props, HTMLTextAreaElement>) {
    const input = usePresetProps(rawInput, {
        target: 'field',
        nativeOnly: ['rows'],
    });
    const controller = useFormField<string>(input.name);
    const bound =
        controller &&
        input.value === undefined &&
        input.defaultValue === undefined &&
        (typeof controller.value === 'string' || controller.value === undefined);
    const props: typeof input = bound
        ? {
              ...input,
              value: typeof controller.value === 'string' ? controller.value : '',
              disabled: input.disabled || controller.disabled,
              error: input.error ?? controller.error,
              onValueChange: (value, details) => {
                  controller.change(value);
                  input.onValueChange?.(value, details);
              },
          }
        : input;
    const { box, rest } = splitBoxLayout(props);
    const {
        ref,
        className,
        style,
        frontend,
        color,
        font,
        placeholder_color,
        seed,
        loading = false,
        label,
        label_color,
        comment,
        rows = 3,
        auto_grow,
        autoContinue,
        slots,
        layout: fieldLayout = 'column',
        gap,
        length,
        show_count,
        count_placement = 'inside',
        error,
        error_placement = 'inside',
        onChange,
        onValueChange,
        onFocus,
        onBlur,
        required,
        emptyMessage,
        validate,
        state,
        link_state,
        field_class_name,
        field: fieldStyle,
        'data-point-events': pointEvents,
        ...native
    } = rest;
    const policy = useMemo(() => textareaConfig.policy({ length }), [length?.min, length?.max]);
    const field = useField<HTMLTextAreaElement>({
        ref,
        id: native.id,
        value: native.value,
        defaultValue: native.defaultValue,
        inputProps: native,
        policy,
        error,
        seed,
        required,
        emptyMessage,
        validate,
        disabled: native.disabled,
        readOnly: native.readOnly,
        onChange,
        onValueChange,
        onFocus,
        onBlur,
        onInvalid: native.onInvalid,
        onKeyDown: native.onKeyDown,
    });
    const editing = useTextareaEditing(
        field.control.target,
        {
            auto_grow,
            autoContinue,
            rows,
            loading,
            disabled: native.disabled,
            readOnly: native.readOnly,
        },
        field.value.current,
    );
    const layout = { ...box, color, placeholder_color };
    const feedback = useFieldFeedback({
        id: field.id,
        error: field.validation.message,
        comment,
        placement: error_placement,
        active: field.focus.active,
        describedBy: native['aria-describedby'],
        paddingLeft: fieldHelperPaddingLeft(layout.p, layout.pl),
    });
    const counter = {
        visible: show_count ?? length?.max !== undefined,
        placement: count_placement,
        text: field.value.current.length + '/' + (length?.max ?? textareaConfig.counterMaximum),
    };

    return {
        layout: {
            className: cx(
                styles.Textarea,
                ...fieldRootLayoutClasses(classes, { hide: box.hide }),
                className,
            ),
            style,
            frontend,
            link_state,
            'data-point-events': pointEvents,
            ...stateProps(
                state,
                field.focus.active && 'active',
                field.validation.message && 'error',
                native.disabled && 'disabled',
            ),
        },
        label: label ? { text: label, color: label_color, htmlFor: field.id, required } : undefined,
        control: {
            appearance: {
                'data-ui-preset-field': '',
                className: cx(
                    ...fieldLayoutClasses(classes, nativeFieldLayout(layout)),
                    ...classes.value('grow', box.grow),
                    field_class_name,
                ),
                ...stateProps(
                    state,
                    native.disabled && 'disabled',
                    field.validation.message && 'error',
                    field.focus.active && 'active',
                    field.value.hasValue && 'filled',
                ),
            },
            focus: field.focus.request,
            loading,
            rows,
            auto_grow,
            slots,
            layout: fieldLayout,
            gap,
            fieldStyle,
            counter,
            feedback: feedback.inline,
            native: {
                ...native,
                ...field.control.props,
                ...field.events,
                rows,
                minLength: length?.min ?? native.minLength,
                maxLength: length?.max ?? native.maxLength,
                'aria-describedby': feedback.describedBy,
                onInput(event: React.InputEvent<HTMLTextAreaElement>) {
                    editing.measure();
                    native.onInput?.(event);
                },
                onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
                    field.events.onKeyDown(event);
                    editing.continueLine(event);
                },
                onBlur(event: React.FocusEvent<HTMLTextAreaElement>) {
                    field.events.onBlur(event);
                    field.focus.leave(false);
                },
            },
            ref: field.control.ref,
        },
        error: feedback.below.error,
        comment: feedback.below.comment,
        counter,
    };
}
