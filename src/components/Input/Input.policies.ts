import { EMAIL_REGEX } from '../../validation';
import { UI_MESSAGES } from '../../core/base/messages';
import type { FieldPolicy } from '../../core/fields/policy';
import { DEFAULT_PHONE_FORMAT, emptyValue, formatPhone, isEmpty as isPhoneEmpty, normalizePhoneInput, stripPrefix, validate as validatePhone, type Format as PhoneFormat } from '../../core/fields/phone';
import { calculateNumberStep, isNumberCharacterAllowed, normalizeNumberOptions } from './formats/number';

export interface InputModeOptions {
  type?: React.HTMLInputTypeAttribute;
  phoneFormat?: PhoneFormat;
  min?: string | number;
  max?: string | number;
  numberOptions?: readonly number[];
}

function identity(value: string): string {
  return value;
}

export function createStandardPolicy(
  draftKey: string,
  binding: 'native' | 'model' = 'native',
): FieldPolicy {
  return {
    initial: () => '',
    value: {
      draftKey,
      binding,
      supportsSeed: true,
      normalize: identity,
      display: identity,
      isEmpty: (value) => value.trim().length === 0,
      edit: (value) => ({ value }),
      finish: () => null,
    },
    validation: {
      whileEditing: true,
      check: (value, validate) => validate?.(value),
    },
    blur: 'control',
    keyboard: { allowsKey: () => true },
  };
}

export function createTextPolicy(_options: InputModeOptions): FieldPolicy {
  return createStandardPolicy('native');
}

export function createEmailPolicy(_options: InputModeOptions): FieldPolicy {
  const policy = createStandardPolicy('native');
  return {
    ...policy,
    validation: {
      whileEditing: true,
      check: (value, validate) => {
        if (value && !EMAIL_REGEX.test(value)) return UI_MESSAGES.validation.email;
        return validate?.(value);
      },
    },
  };
}

export function createPhonePolicy(options: InputModeOptions): FieldPolicy {
  const phoneFormat = options.phoneFormat ?? DEFAULT_PHONE_FORMAT;
  return {
    initial: () => emptyValue(phoneFormat),
    value: {
      draftKey: 'phone',
      binding: 'model',
      supportsSeed: false,
      normalize: (value) => formatPhone(value, phoneFormat) || emptyValue(phoneFormat),
      display: (value) => stripPrefix(value, phoneFormat),
      isEmpty: (value) => isPhoneEmpty(value, phoneFormat),
      edit: (raw, selectionStart, selectionEnd) => {
        const edit = normalizePhoneInput(raw, selectionStart, selectionEnd, phoneFormat);
        return {
          value: edit.formatted,
          displayValue: edit.displayValue,
          selectionStart: edit.selectionStart,
          selectionEnd: edit.selectionEnd,
        };
      },
      finish: () => null,
    },
    validation: {
      whileEditing: true,
      check: (value, validate) => {
        if (value) return validatePhone(value, phoneFormat);
        return validate?.(value);
      },
    },
    blur: 'control',
    keyboard: { allowsKey: () => true },
  };
}

export function createNumberPolicy(options: InputModeOptions): FieldPolicy {
  const min = options.min === undefined ? undefined : Number(options.min);
  const max = options.max === undefined ? undefined : Number(options.max);
  const numberOptions = normalizeNumberOptions(options.numberOptions);
  const standard = createStandardPolicy('native');
  return {
    ...standard,
    value: {
      ...standard.value,
      edit: (raw) => {
        if (min === undefined || !Number.isFinite(min) || min < 0 || !raw.trim().startsWith('-')) {
          return { value: raw };
        }

        const stripped = raw.replace(/^-+/, '');
        const value = stripped === '-' ? '' : stripped;
        return { value, displayValue: value, validation: 'commit', writeDisplay: true };
      },
      step: (value, delta, input) => {
        const next = calculateNumberStep({
          currentValue: value,
          options: numberOptions,
          delta,
          min,
          max,
          field: input,
        });
        if (next === undefined || String(next) === value) return null;
        const nextValue = String(next);
        return {
          value: nextValue,
          displayValue: nextValue,
          validation: 'commit',
          writeDisplay: true,
        };
      },
    },
    validation: {
      whileEditing: true,
      check: (value, validate) => validate?.(value),
    },
    keyboard: { allowsKey: (key) => isNumberCharacterAllowed(key, min) },
  };
}
