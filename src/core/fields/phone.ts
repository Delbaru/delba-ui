import { formatUiMessage, UI_MESSAGES } from '../base/messages';
import { type Format, DEFAULT_PHONE_FORMAT, MIN_UNKNOWN_DIGITS, digitsOf, dialDigits, phoneDigitMessage, extractDigits, formatPhone, stripPrefix } from './PhoneFormat';
export { type Format, type MaskPart, DEFAULT_PHONE_FORMAT, extractDigits, formatPhone, stripPrefix, placeholderText, maxLengthOf, maskGroups } from './PhoneFormat';

/** Preserve the logical national-digit selection when separators move during native editing. */
export function normalizePhoneInput(
  rawValue: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  format: Format = DEFAULT_PHONE_FORMAT,
) {
  const formatted = formatPhone(rawValue, format);
  const displayValue = stripPrefix(formatted, format);

  const mapSelectionOffset = (rawOffset: number | null): number | null => {
    if (rawOffset === null) return null;
    if (rawOffset === rawValue.length) return displayValue.length;

    const digitsBeforeCursor = digitsOf(rawValue.slice(0, rawOffset)).length;
    if (digitsBeforeCursor === 0) return 0;

    let digitsSeen = 0;
    for (let index = 0; index < displayValue.length; index += 1) {
      const currentCharacter = displayValue[index];
      if (!currentCharacter || !/\d/.test(currentCharacter)) continue;

      digitsSeen += 1;
      if (digitsSeen !== digitsBeforeCursor) continue;

      let displayOffset = index + 1;
      const previousRawCharacter = rawValue[rawOffset - 1];
      const cursorFollowedASeparator =
        rawOffset > 0 && previousRawCharacter !== undefined && !/\d/.test(previousRawCharacter);

      if (cursorFollowedASeparator) {
        while (displayOffset < displayValue.length) {
          const nextCharacter = displayValue[displayOffset];
          if (!nextCharacter || /\d/.test(nextCharacter)) break;
          displayOffset += 1;
        }
      }

      return displayOffset;
    }

    return displayValue.length;
  };

  return {
    formatted,
    displayValue,
    selectionStart: mapSelectionOffset(selectionStart),
    selectionEnd: mapSelectionOffset(selectionEnd),
  };
}

/** true если пользователь не ввёл ни одной цифры. */
export const isEmpty = (raw: string, format: Format = DEFAULT_PHONE_FORMAT): boolean =>
  extractDigits(raw, format).length === 0;

/** Валидация: undefined = ок, строка = сообщение об ошибке. */
export const validate = (
  raw: string,
  format: Format = DEFAULT_PHONE_FORMAT,
): string | undefined => {
  const d = extractDigits(raw, format);

  if (d.length === 0) return undefined;

  if (format.digits === undefined) {
    return d.length >= MIN_UNKNOWN_DIGITS ? undefined : UI_MESSAGES.validation.phoneIncomplete;
  }

  if (d.length === format.digits) return undefined;

  const total = dialDigits(format).length + format.digits;

  return formatUiMessage(phoneDigitMessage(total), { count: total });
};

/** Пустое значение поля — один префикс. */
export const emptyValue = (format: Format = DEFAULT_PHONE_FORMAT): string => `${format.dial} `;
