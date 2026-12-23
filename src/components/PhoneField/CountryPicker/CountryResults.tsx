import type { CountryCode } from 'libphonenumber-js/min';

import { Button } from '../../Button';
import { Flex } from '../../Flex';
import { Text } from '../../Text';
import type { groupPhoneCountries } from '../countries';
import styles from './CountryResults.module.scss';

interface ResultsProps {
  countryGroups: ReturnType<typeof groupPhoneCountries>;
  country: CountryCode;
  words: { countries: string; empty: string };
  select(code: CountryCode): void;
}

export function CountryResults({ countryGroups, country, words, select }: ResultsProps) {
  return (
    <Flex
        className={styles.CountryResults}
        dir={['column', 'column', 'column']}
        max_h={[280, 280, 280]}
        min_h={[0, 0, 0]}
        role="group"
        aria-label={words.countries}
    >
      {countryGroups.length > 0 ? (
        countryGroups.map((group, groupIndex) => (
          <Flex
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
                    onClick={() => select(option.code)}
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
  );
}
