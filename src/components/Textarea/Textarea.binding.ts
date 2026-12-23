'use client';

import type { WithRef } from '#core';
import { useFormField } from '#core/Form';
import { usePresetProps } from '../../core/Preset/usePresetProps';
import type { Props } from './Textarea.types';

export function useTextareaBinding(rawInput: WithRef<Props, HTMLTextAreaElement>): WithRef<Props, HTMLTextAreaElement> {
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
    return bound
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
}
