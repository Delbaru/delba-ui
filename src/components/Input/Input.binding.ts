'use client';

import { useLayoutEffect, useRef } from 'react';
import { useMergedRefs, type WithRef } from '#core';
import { useFormField } from '#core/Form';
import type { Props } from './Input.types';

export function useInputBinding(
    props: WithRef<Props, HTMLInputElement>,
): WithRef<Props, HTMLInputElement> {
    const field = useFormField<unknown>(props.name);
    const nativeFile = useRef<HTMLInputElement | null>(null);
    const fileRef = useMergedRefs(nativeFile, props.ref);
    const files =
        props.type === 'file' &&
        props.value === undefined &&
        props.defaultValue === undefined &&
        field &&
        (Array.isArray(field.value) || field.value === undefined)
            ? ((field.value as File[] | undefined) ?? [])
            : undefined;

    // Clear obsolete native selections after reset or acknowledgement. The form
    // controller still holds the File objects because FileList cannot be assigned.
    useLayoutEffect(() => {
        const node = nativeFile.current;
        if (!files || !node) return;
        const selected = Array.from(node.files ?? []);
        if (selected.some((file) => !files.includes(file))) node.value = '';
    });

    if (!field || props.value !== undefined || props.defaultValue !== undefined) return props;
    if (files) {
        return {
            ...props,
            ref: fileRef,
            value: undefined,
            defaultValue: undefined,
            seed: undefined,
            disabled: props.disabled || field.disabled,
            error: props.error ?? field.error,
            onChange: (event) => {
                props.onChange?.(event);
                if (!event.defaultPrevented && !field.disabled)
                    field.change(Array.from(event.currentTarget.files ?? []));
            },
        };
    }
    if (props.type === 'file' || (field.value !== undefined && typeof field.value !== 'string'))
        return props;
    return {
        ...props,
        value: field.value ?? '',
        disabled: props.disabled || field.disabled,
        error: props.error ?? field.error,
        onValueChange: (value, details) => {
            field.change(value);
            props.onValueChange?.(value, details);
        },
    };
}
