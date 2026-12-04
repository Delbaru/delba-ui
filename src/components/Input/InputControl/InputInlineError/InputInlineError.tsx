
import { Flex } from '../../../Flex';
import { Text } from '../../../Text';
import styles from './InputInlineError.module.scss';

/** Overlay leaves the native input mounted so focus and selection survive validation. */
export function InputInlineError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <Flex
        className={styles.InputInlineError}
        position={['absolute', 'absolute', 'absolute']}
        top={[0, 0, 0]}
        bottom={[0, 0, 0]}
        left={[0, 0, 0]}
        right={[0, 0, 0]}
        min_w={[0, 0, 0]}
        align={['center', 'center', 'center']}
        frontend={{
            motion: {
                animate: {
                    appearance: {
                        when: 'load',
                        effect: 'fade',
                        duration: 'fast',
                    },
                },
            },
        }}
    >
      <Text
          font="inherit"
          id={id}
          role="alert"
          className={styles.text}
          min_w={[0, 0, 0]}
      >
        {message}
      </Text>
    </Flex>
  );
}
