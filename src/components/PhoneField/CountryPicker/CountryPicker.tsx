
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { getCountryCallingCode, type CountryCode } from 'libphonenumber-js/min';

import { Button } from '../../Button';
import { Dropdown } from '../../Dropdown';
import { Flex } from '../../Flex';
import { Input } from '../../Input';
import { Text } from '../../Text';
import { filterPhoneCountries, groupPhoneCountries, type PhoneCountryOption } from '../countries';
import styles from './CountryPicker.module.scss';

interface CountryPickerProps {
  countries: readonly PhoneCountryOption[];
  country: CountryCode;
  disabled?: boolean;
  locale: string;
  onSelect: (country: CountryCode) => void;
}

const RUSSIAN = {
  country: 'Страна',
  choose: 'Выберите страну',
  search: 'Поиск стран',
  countries: 'Страны',
  empty: 'Страны не найдены',
};
const ENGLISH = {
  country: 'Country',
  choose: 'Choose a country',
  search: 'Search countries',
  countries: 'Countries',
  empty: 'No countries found',
};

// Поиск и список обновляются независимо от ввода номера в соседнем input.
export const CountryPicker = memo(function CountryPicker({
  countries,
  country,
  disabled,
  locale,
  onSelect,
}: CountryPickerProps) {
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);
  const cancelFocus = useRef<(() => void) | null>(null);
  const countryName = countries.find(({ code }) => code === country)?.name ?? country;
  const countryGroups = useMemo(
    () => groupPhoneCountries(filterPhoneCountries(countries, query)),
    [countries, query],
  );
  const words = locale.toLowerCase().startsWith('ru') ? RUSSIAN : ENGLISH;

  useEffect(
    () => () => {
      cancelFocus.current?.();
    },
    [],
  );

  function handleTriggerClick(event: MouseEvent<HTMLElement>) {
    if (event.currentTarget.getAttribute('aria-expanded') === 'true') return;
    const view = event.currentTarget.ownerDocument.defaultView;
    if (!view) return;
    cancelFocus.current?.();
    const frame = view.requestAnimationFrame(() => {
      cancelFocus.current = null;
      searchRef.current?.focus();
    });
    cancelFocus.current = () => view.cancelAnimationFrame(frame);
  }

  function handleCountryChange(nextCountry: CountryCode, close: () => void) {
    onSelect(nextCountry);
    setQuery('');
    close();
  }

  return (
    <Dropdown
        className={styles.CountryPicker}
        panel={{
        portal: true,
        strategy: 'fixed',
        side: 'start',
        className: styles.countryPanel,
        keepMounted: false,
      }}
        trigger={
        <Button
            type="button"
            disabled={disabled}
            onClick={handleTriggerClick}
            aria-label={`${words.country}: ${countryName} (${country})`}
            aria-haspopup="dialog"
            className={styles.countryTrigger}
        >
          {country} +{getCountryCallingCode(country)}
        </Button>
      }
    >
      {(close) => (
        <Flex
            dir={['column', 'column', 'column']}
            w={[320, 320, 320]}
            max_h={[
            'var(--floating-available)',
            'var(--floating-available)',
            'var(--floating-available)',
          ]}
            max_w={[
            'calc(100vw - 32 * var(--rpx))',
            'calc(100vw - 32 * var(--rpx))',
            'calc(100vw - 32 * var(--rpx))',
          ]}
            border_width={1}
            border_style="solid"
            border_color="var(--line)"
            r={[8, 8, 8]}
            bg={['var(--background)', 'var(--background)', 'var(--background)']}
            className={styles.countryContent}
            role="dialog"
            aria-label={words.choose}
        >
          <Flex
              p={[8, 8, 8]}
              border_bottom={[
              'calc(1 * var(--rpx)) solid var(--line)',
              'calc(1 * var(--rpx)) solid var(--line)',
              'calc(1 * var(--rpx)) solid var(--line)',
            ]}
          >
            <Input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                aria-label={words.search}
                placeholder={words.search}
                disabled={disabled}
                w={['100%', '100%', '100%']}
            />
          </Flex>
          <Flex
              className={styles.countryResults}
              dir={['column', 'column', 'column']}
              max_h={[280, 280, 280]}
              min_h={[0, 0, 0]}
              role="group"
              aria-label={words.countries}
          >
            {countryGroups.length > 0 ? (
              countryGroups.map((group, groupIndex) => (
                <Flex
                    className={styles.countryGroup}
                    dir={['column', 'column', 'column']}
                    border_top={
                    groupIndex > 0
                      ? [
                          'calc(1 * var(--rpx)) solid var(--line)',
                          'calc(1 * var(--rpx)) solid var(--line)',
                          'calc(1 * var(--rpx)) solid var(--line)',
                        ]
                      : [null, null, null]
                  }
                    key={group.callingCode}
                >
                  <Text
                      as="div"
                      font={['caption', 'caption', 'caption']}
                      p={[4, 4, 4]}
                      pl={[12, 12, 12]}
                      bg={['var(--background)', 'var(--background)', 'var(--background)']}
                      color="var(--text-muted)"
                      className={styles.countryGroupLabel}
                  >
                    +{group.callingCode}
                  </Text>
                  <Flex dir={['column', 'column', 'column']}>
                    {group.countries.map((option) => (
                      <Button
                          key={option.code}
                          type="button"
                          bg="var(--secondary)"
                          color="var(--on-fill, var(--secondary-foreground))"
                          p={0}
                          pl={64}
                          pr={64}
                          r="var(--button-radius, var(--radius-sm))"
                          border_width={2}
                          border_style="solid"
                          border_color="var(--secondary)"
                          states={{
                              hover: {
                                  bg: 'var(--secondary-hover)',
                                  border_color: 'var(--secondary-hover)',
                              },
                              pressed: {
                                  bg: 'var(--secondary-pressed)',
                                  border_color: 'var(--secondary-pressed)',
                              },
                              disabled: {
                                  opacity: 0.2,
                              },
                          }}
                          aria-pressed={option.code === country}
                          w={['100%', '100%', '100%']}
                          justify={['space_between', 'space_between', 'space_between']}
                          onClick={() => handleCountryChange(option.code, close)}
                      >
                        <Text
                            as="span"
                            font={['inherit', 'inherit', 'inherit']}
                        >
                          {option.name} ({option.code})
                        </Text>
                        <Text
                            as="span"
                            font={['inherit', 'inherit', 'inherit']}
                        >
                          +{option.callingCode}
                        </Text>
                      </Button>
                    ))}
                  </Flex>
                </Flex>
              ))
            ) : (
              <Text
                  as="div"
                  font={['body', 'body', 'body']}
                  p={[12, 12, 12]}
                  color="var(--text-muted)"
              >
                {words.empty}
              </Text>
            )}
          </Flex>
        </Flex>
      )}
    </Dropdown>
  );
});
