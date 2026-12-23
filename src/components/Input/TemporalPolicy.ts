import type { FieldPolicy } from '../../core/fields/policy';
import { normalizeConstraintValue, validateDateBounds, validateTimeBounds } from './formats/constraints';
import * as dateFormat from '../../core/fields/date';
import * as timeFormat from './formats/time';
import { type InputModeOptions, createStandardPolicy } from './Input.policies';

export function createDatePolicy(options: InputModeOptions): FieldPolicy {
  const min = normalizeConstraintValue(options.min);
  const max = normalizeConstraintValue(options.max);
  const standard = createStandardPolicy('date', 'model');
  return {
    ...standard,
    value: {
      ...standard.value,
      supportsSeed: false,
      edit: () => null,
      normalize: dateFormat.normalizeDisplayValue,
      finish: (value) => {
        const normalized = dateFormat.normalizeDisplayValue(value);
        return normalized === value
          ? null
          : {
              value: normalized,
              displayValue: normalized,
              validation: 'commit',
              writeDisplay: true,
            };
      },
    },
    validation: {
      whileEditing: false,
      check: (value, validate) =>
        dateFormat.validate(value) ?? validateDateBounds(value, min, max) ?? validate?.(value),
    },
    blur: 'scope',
  };
}

export function createTimePolicy(options: InputModeOptions): FieldPolicy {
  const min = normalizeConstraintValue(options.min);
  const max = normalizeConstraintValue(options.max);
  const standard = createStandardPolicy('time', 'model');
  return {
    ...standard,
    value: {
      ...standard.value,
      supportsSeed: false,
      normalize: timeFormat.normalize,
      edit: (raw, selectionStart, selectionEnd) => {
        const edit = timeFormat.normalizeEdit(raw, selectionStart, selectionEnd);
        return {
          value: edit.value,
          displayValue: edit.value,
          selectionStart: edit.selectionStart,
          selectionEnd: edit.selectionEnd,
          validation: 'commit',
          writeDisplay: false,
        };
      },
      finish: () => null,
    },
    validation: {
      whileEditing: false,
      check: (value, validate) =>
        timeFormat.validate(value) ?? validateTimeBounds(value, min, max) ?? validate?.(value),
    },
    blur: 'control',
    keyboard: { allowsKey: () => true },
  };
}
