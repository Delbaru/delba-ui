
import { maskGroups, type Format as PhoneFormat } from '../../../../core/fields/phone';
import { Flex } from '../../../Flex';
import { Text } from '../../../Text';
import styles from './InputPhoneMask.module.scss';

/** Visual hint; the native input owns focus, value and accessible name. */
export function InputPhoneMask({ format }: { format: PhoneFormat }) {
  return (
    <Flex
        aria-hidden="true"
        className={styles.InputPhoneMask}
        gap={[4, 2, 4]}
        align={['center', 'center', 'center']}
    >
      {maskGroups(format).map((group, groupIndex) => (
        <Flex
            key={groupIndex}
            align={['center', 'center', 'center']}
        >
          {group.map((part, partIndex) => (
            <Text
                font="inherit"
                key={partIndex}
                as="span"
            >
              {part.text}
            </Text>
          ))}
        </Flex>
      ))}
    </Flex>
  );
}
