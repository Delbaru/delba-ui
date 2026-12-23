import { EMAIL_PATTERN } from '../../validation';
import type { FieldPolicy } from '../../core/fields/policy';
import { isEmpty as isPhoneEmpty, maxLengthOf as phoneMaxLength, placeholderText as phonePlaceholder, type Format as PhoneFormat } from '../../core/fields/phone';
import * as dateFormat from '../../core/fields/date';
import * as timeFormat from './formats/time';
import { type InputModeOptions, createTextPolicy, createEmailPolicy, createPhonePolicy, createNumberPolicy } from './Input.policies';
import { createDatePolicy, createTimePolicy } from './TemporalPolicy';

export interface InputModeNativeOptions {
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  length?: { min?: number; max?: number };
}

export interface InputModeDecoration {
  phone?: PhoneFormat;
  empty: boolean;
  time?: { showMask: boolean; value: string; suffix: string };
}

interface ModeDefinition {
  kind: string;
  nativeType: React.HTMLInputTypeAttribute;
  policy(options: InputModeOptions): FieldPolicy;
  locksAutofill: boolean;
  calendar?: boolean;
  error_placement?: 'below';
  nativeAttributes(
    value: string,
    active: boolean,
    options: InputModeNativeOptions,
    phoneFormat: PhoneFormat,
  ): React.InputHTMLAttributes<HTMLInputElement>;
  decoration(value: string, active: boolean, phoneFormat: PhoneFormat): InputModeDecoration;
}

function basicNativeAttributes(
  type: React.HTMLInputTypeAttribute,
  options: InputModeNativeOptions,
): React.InputHTMLAttributes<HTMLInputElement> {
  return {
    type,
    inputMode: options.inputMode,
    minLength: options.length?.min ?? options.minLength,
    maxLength: options.length?.max ?? options.maxLength,
  };
}

export const nativeModeDefinitions = {
  text: {
    kind: 'text',
    nativeType: 'text',
    policy: createTextPolicy,
    locksAutofill: true,
    nativeAttributes: (_value, _active, options) => basicNativeAttributes('text', options),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  search: {
    kind: 'text',
    nativeType: 'search',
    policy: createTextPolicy,
    locksAutofill: true,
    nativeAttributes: (_value, _active, options) => basicNativeAttributes('search', options),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  email: {
    kind: 'email',
    nativeType: 'text',
    policy: createEmailPolicy,
    locksAutofill: true,
    nativeAttributes: (_value, _active, options) => ({
      ...basicNativeAttributes('text', options),
      inputMode: 'email',
      pattern: options.pattern ?? EMAIL_PATTERN,
    }),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  tel: {
    kind: 'phone',
    nativeType: 'text',
    policy: createPhonePolicy,
    locksAutofill: true,
    error_placement: 'below',
    nativeAttributes: (_value, _active, options, phoneFormat) => ({
      ...basicNativeAttributes('text', options),
      inputMode: 'tel',
      placeholder: options.placeholder ?? phonePlaceholder(phoneFormat),
      maxLength: options.length?.max ?? phoneMaxLength(phoneFormat),
    }),
    decoration: (value, _active, phoneFormat) => ({
      phone: phoneFormat,
      empty: isPhoneEmpty(value, phoneFormat),
    }),
  },
  number: {
    kind: 'number',
    nativeType: 'number',
    policy: createNumberPolicy,
    locksAutofill: false,
    nativeAttributes: (_value, _active, options) => basicNativeAttributes('number', options),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  date: {
    kind: 'date',
    nativeType: 'text',
    policy: createDatePolicy,
    locksAutofill: false,
    calendar: true,
    nativeAttributes: (_value, _active, options) => ({
      ...basicNativeAttributes('text', options),
      readOnly: true,
      maxLength: dateFormat.maxLength,
    }),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  data: {
    kind: 'date',
    nativeType: 'text',
    policy: createDatePolicy,
    locksAutofill: false,
    calendar: true,
    nativeAttributes: (_value, _active, options) => ({
      ...basicNativeAttributes('text', options),
      readOnly: true,
      maxLength: dateFormat.maxLength,
    }),
    decoration: (value) => ({ empty: value.length === 0 }),
  },
  time: {
    kind: 'time',
    nativeType: 'text',
    policy: createTimePolicy,
    locksAutofill: false,
    nativeAttributes: (value, active, options) => ({
      ...basicNativeAttributes('text', options),
      inputMode: 'numeric',
      placeholder: active || Boolean(value) ? '' : (options.placeholder ?? timeFormat.placeholder),
      minLength: 5,
      maxLength: timeFormat.maxLength,
    }),
    decoration: (value, active) => {
      const showMask = active || Boolean(value);
      return {
        empty: value.length === 0,
        time: {
          showMask,
          value,
          suffix: showMask ? timeFormat.getMaskSuffix(value) : '',
        },
      };
    },
  },
} as const satisfies Record<string, ModeDefinition>;
export const unknownModeDefinition = {
  ...nativeModeDefinitions.text,
  locksAutofill: false,
} as const;
