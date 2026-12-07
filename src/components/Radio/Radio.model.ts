'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useId, type LabelHTMLAttributes } from 'react';
import {
    compose as composeEventHandlers,
    classes as cx,
    createLayoutClasses,
    stateProps,
    visibilityClasses,
    splitBoxLayout,
    splitRootDomProps,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import { useFormField } from '#core/Form';
import { radioDefaults } from './Radio.config';
import type { Props } from './Radio.types';
import styles from './Radio.module.scss';

const classes = createLayoutClasses();

export function useRadio(input: WithRef<Props, HTMLInputElement>) {
    const {
        frontend,
        ref,
        className = '',
        style,
        children,
        gap,
        id: idProp,
        state,
        tone,
        size,
        dot_size,
        indicator = true,
        link_state,
        'data-point-events': dataPointEvents,
        ...layoutProps
    } = usePresetProps(input);
    const { perspective_3d, parallax, animate } = frontend?.motion ?? {};
    const { box, rest } = splitBoxLayout(layoutProps);
    const { rootProps, elementProps } = splitRootDomProps(
        rest as typeof rest & Record<string, unknown>,
    );
    const props = elementProps;
    const generatedId = useId();
    const id = idProp ?? generatedId;
    const field = useFormField<string | null>(props.name);
    const bound =
        field &&
        props.checked === undefined &&
        props.defaultChecked === undefined &&
        typeof props.value === 'string' &&
        (field.value === undefined || field.value === null || typeof field.value === 'string');
    const inputProps = bound
        ? {
              ...props,
              checked: field.value === props.value,
              disabled: props.disabled || field.disabled,
              'aria-invalid': props['aria-invalid'] ?? Boolean(field.error),
              onChange: composeEventHandlers(
                  props.onChange,
                  (event) => {
                      if (event.currentTarget.checked && !field.disabled)
                          field.change(props.value as string);
                  },
                  { cancelable: true },
              ),
          }
        : props;
    const isDisabled = Boolean(inputProps.disabled);
    const element = useElement<HTMLLabelElement>({
        motion: { perspective_3d, parallax, animate, disabled: isDisabled },
        style: {
            ...(size != null ? { '--radio-box': size } : undefined),
            ...(dot_size != null ? { '--radio-dot': dot_size } : undefined),
            ...style,
        },
        linkState: isDisabled ? undefined : link_state,
    });

    const invalid = inputProps['aria-invalid'];
    return {
        gap: gap ?? radioDefaults.gap,
        children,
        indicator,
        label: {
            ref: element.ref,
            htmlFor: id,
            'data-point-events': dataPointEvents,
            ...(rootProps as LabelHTMLAttributes<HTMLLabelElement>),
            'data-tone': tone,
            ...element.attributes,
            ...element.events,
            className: cx(styles.Radio, element.className, ...visibilityClasses(classes, box.hide), className),
            style: element.style,
            ...stateProps(
                state,
                Boolean(inputProps.checked) && 'active',
                Boolean(invalid && invalid !== 'false') && 'error',
                isDisabled && 'disabled',
            ),
        },
        effects: element.effects,
        input: { ref, id, type: 'radio' as const, className: styles.Input, ...inputProps },
    };
}
