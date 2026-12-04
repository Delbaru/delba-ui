import type { ChangeEventHandler } from 'react';
import type { CountryCode } from 'libphonenumber-js/min';
import type { FieldValueChangeDetails } from '#core';
import type { Props as InputProps } from '../Input';
import type { PhoneCountryConfig } from './countries';
import type { PhoneNumberDetails } from './phone-number';

export interface Props
  extends Omit<
    InputProps,
    | 'type'
    | 'phone'
    | 'collapse'
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'onChange'
    | 'slots'
  > {
    frontend?: InputProps['frontend'];
  /** Country catalogue and initial country. `default` must be included in `countries`. */
  country: PhoneCountryConfig;
  /** Controlled E.164 number; incomplete input is emitted as a partial international value. */
  value: string;
  /** Receives the actual native input change event unchanged. */
  onChange?: ChangeEventHandler<HTMLInputElement>;
  /** Receives the E.164 model value, including useful partial values while editing. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** Collapse the whole field, including country picker, label and helper text. */

  /** Locale used for country names, kept explicit for consistent server/client rendering. */
  locale?: string;
  /** Дополнительная часть справа; левую часть занимает выбор страны. */
  slots?: Pick<NonNullable<InputProps['slots']>, 'end'>;
}

export type ChangeDetails = PhoneNumberDetails &
  FieldValueChangeDetails<HTMLInputElement>;

export type PhoneCountryCode = CountryCode;
