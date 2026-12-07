'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useEffect, useId, useRef, useState, type LabelHTMLAttributes } from 'react';
import {
    classes as cx,
    createLayoutClasses,
    splitBoxLayout,
    splitRootDomProps,
    stateProps,
    visibilityClasses,
    useMergedRefs,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import { useFormField } from '#core/Form';
import { compose as composeEventHandlers } from '../../core/composeEventHandlers';
import { useFormReset } from '../../core/useFormReset';
import { checkboxDefaults } from './Checkbox.config';
import type { Props } from './Checkbox.types';
import styles from './Checkbox.module.scss';

const classes = createLayoutClasses();

export function useCheckbox(input: WithRef<Props, HTMLInputElement>) {
    const {
        frontend,
        ref,
        className = '',
        style,
        children,
        indeterminate = false,
        align = checkboxDefaults.alignment,
        gap,
        onMouseEnter,
        onMouseLeave,
        onClick,
        onFocus,
        onBlur,
        id: idProp,
        state,
        link_state,
        size,
        icon_size,
        indicator = true,
        'data-point-events': dataPointEvents,
        ...props
    } = usePresetProps(input);
    const { perspective_3d, parallax, animate } = frontend?.motion ?? {};
    const generatedId = useId();
    const id = idProp ?? generatedId;
    const { box, rest } = splitBoxLayout(props);
    const { rootProps, elementProps } = splitRootDomProps(
        rest as typeof rest & Record<string, unknown>,
    );
    const { 'data-error': explicitError, ...nativeProps } = elementProps;
    const field = useFormField<boolean>(nativeProps.name);
    const bound =
        field &&
        nativeProps.checked === undefined &&
        nativeProps.defaultChecked === undefined &&
        (typeof field.value === 'boolean' || field.value === undefined);
    const dataError = explicitError ?? (bound ? field.error : undefined);
    const inputProps = bound
        ? {
            ...nativeProps,
            checked: Boolean(field.value),
            disabled: nativeProps.disabled || field.disabled,
            'aria-invalid': nativeProps['aria-invalid'] ?? Boolean(field.error),
        }
        : nativeProps;
    const isDisabled = Boolean(inputProps.disabled);
    const [uncontrolledChecked, setUncontrolledChecked] = useState(
        Boolean(inputProps.defaultChecked),
    );
    const isChecked = inputProps.checked ?? uncontrolledChecked;
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const isPassiveReadOnly =
        Boolean(inputProps.readOnly) &&
        !inputProps.onChange &&
        !onClick &&
        !onFocus &&
        !onBlur &&
        !onMouseEnter &&
        !onMouseLeave &&
        !link_state;
    const rootDataPointEvents = dataPointEvents ?? (isPassiveReadOnly ? 'none' : undefined);
    const element = useElement<HTMLLabelElement>({
        motion: { perspective_3d, parallax, animate, disabled: isDisabled },
        style,
        linkState: isDisabled ? undefined : link_state,
        events: isDisabled
            ? undefined
            : [{
                handlers: {
                    onMouseEnter: composeEventHandlers(onMouseEnter, () => setHovered(true)),
                    onMouseLeave: composeEventHandlers(onMouseLeave, () => setHovered(false)),
                    onClick,
                    onFocus: composeEventHandlers(onFocus, () => setFocused(true)),
                    onBlur: composeEventHandlers(onBlur, () => setFocused(false)),
                },
            }],
    });
    const inputRef = useRef<HTMLInputElement | null>(null);
    const setInputRef = useMergedRefs(inputRef, ref);
    useFormReset(inputRef, undefined, () => {
        if (inputProps.checked === undefined)
            setUncontrolledChecked(Boolean(inputProps.defaultChecked));
    });

    useEffect(() => {
        if (inputRef.current) inputRef.current.indeterminate = indeterminate;
    }, [indeterminate]);

    return {
        children,
        label: {
            ref: element.ref,
            htmlFor: id,
            'data-point-events': rootDataPointEvents,
            ...(rootProps as LabelHTMLAttributes<HTMLLabelElement>),
            ...element.attributes,
            ...element.events,
            className: cx(styles.Checkbox, element.className, ...visibilityClasses(classes, box.hide), className),
            style: element.style,
            ...stateProps(
                state,
                (isChecked || indeterminate) && 'active',
                indeterminate && 'mixed',
                dataError && 'error',
                isDisabled && 'disabled',
            ),
        },
        effects: element.effects,
        input: {
            ref: setInputRef,
            id,
            type: 'checkbox' as const,
            className: styles.Input,
            ...inputProps,
            'aria-checked': indeterminate ? 'mixed' as const : inputProps['aria-checked'],
            onChange: composeEventHandlers(
                inputProps.onChange,
                (event) => {
                    if (
                        bound &&
                        !inputProps.readOnly
                    ) field.change(event.currentTarget.checked);
                    else if (inputProps.checked === undefined)
                        setUncontrolledChecked(event.currentTarget.checked);
                },
                { cancelable: true },
            ),
        },
        align,
        gap: gap ?? checkboxDefaults.gap,
        indicator: indicator
            ? {
                  size: size ?? checkboxDefaults.size,
                  icon_size: icon_size ?? checkboxDefaults.icon_size,
                  isChecked: Boolean(isChecked || indeterminate),
                  indeterminate,
                  options: typeof indicator === 'object' ? indicator : undefined,
                  state: stateProps(
                      state,
                      (isChecked || indeterminate) && 'active',
                      (isChecked || indeterminate) && 'checked',
                      indeterminate && 'mixed',
                      !isDisabled && hovered && 'hover',
                      !isDisabled && focused && 'focus',
                      dataError && 'error',
                      isDisabled && 'disabled',
                  ).state,
              }
            : undefined,
    };
}
