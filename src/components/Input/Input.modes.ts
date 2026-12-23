import type { FieldPolicy } from '../../core/fields/policy';
import { DEFAULT_PHONE_FORMAT } from '../../core/fields/phone';
import { normalizeConstraintValue } from './formats/constraints';
import type { InputModeOptions } from './Input.policies';
import { type InputModeNativeOptions, type InputModeDecoration, nativeModeDefinitions, unknownModeDefinition } from './Input.native';
export type { InputModeNativeOptions, InputModeDecoration } from './Input.native';

export type { InputModeOptions } from './Input.policies';

export type InputModeKind =
  (typeof nativeModeDefinitions)[keyof typeof nativeModeDefinitions]['kind'];

export interface ResolvedInputMode {
  kind: InputModeKind;
  inputType: React.HTMLInputTypeAttribute;
  domInputType: React.HTMLInputTypeAttribute;
  locksAutofill: boolean;
  policy: FieldPolicy;
  nativeAttributes(
    value: string,
    active: boolean,
    options: InputModeNativeOptions,
  ): React.InputHTMLAttributes<HTMLInputElement>;
  decoration(value: string, active: boolean): InputModeDecoration;
  calendar: boolean;
  error_placement?: 'below';
  constraints: { min?: string; max?: string; minNumber?: number; maxNumber?: number };
}

function resolve(input: InputModeOptions = {}): ResolvedInputMode {
  const inputType = input.type ?? 'text';
  const phoneFormat = input.phoneFormat ?? DEFAULT_PHONE_FORMAT;
  const isRegistered = Object.prototype.hasOwnProperty.call(nativeModeDefinitions, inputType);
  const definition = isRegistered
    ? nativeModeDefinitions[inputType as keyof typeof nativeModeDefinitions]
    : unknownModeDefinition;
  const policy = definition.policy(input);
  const min = normalizeConstraintValue(input.min);
  const max = normalizeConstraintValue(input.max);
  const minNumber = input.min === undefined ? undefined : Number(input.min);
  const maxNumber = input.max === undefined ? undefined : Number(input.max);

  return {
    kind: definition.kind,
    inputType,
    domInputType: isRegistered ? definition.nativeType : inputType,
    locksAutofill: definition.locksAutofill,
    policy,
    nativeAttributes: (value, active, options) =>
      definition.nativeAttributes(value, active, options, phoneFormat),
    decoration: (value, active) => definition.decoration(value, active, phoneFormat),
    calendar: 'calendar' in definition ? definition.calendar : false,
    error_placement: 'error_placement' in definition ? definition.error_placement : undefined,
    constraints: { min, max, minNumber, maxNumber },
  };
}

export const inputModes = {
  definitions: nativeModeDefinitions,
  resolve,
};
