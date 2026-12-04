
import { useEffect, useRef } from 'react';
import { Flex } from '../../Flex';
import { Icon } from '../../Icon/Icon';
import { Text } from '../../Text';
import { Button } from '../../Button';
import { TOAST_TONES } from '../Toast.config';
import type { Item as ToastItem } from '../Toast.types';
import type { Props as ToastProviderProps } from '../ToastProvider';
import styles from './ToastCard.module.scss';

export function ToastCard({ item, onExited, onDismiss, renderToast }: {
  item: ToastItem; onExited: () => void; onDismiss: () => void;
  renderToast?: ToastProviderProps['renderToast'];
}) {
  const tone = TOAST_TONES[item.tone ?? 'success'];
  const entered = useRef(item.open);
  if (item.open) entered.current = true;
  useEffect(() => {
    // An item evicted before its first commit has no exit transition to acknowledge it.
    if (!item.open && !entered.current) onExited();
  }, [item.open, onExited]);

  return (
    <Flex
        className={styles.ToastCard}
        frontend={{
            collapse: {
                open: item.open,
                appear: true,
                gap: [12, 12, 12],
                fade: true,
                onEnd: item.open ? undefined : onExited,
            },
        }}
        dir={['column', 'column', 'column']}
    >
      {renderToast ? renderToast(item, onDismiss) : <Flex
          align={['center', 'center', 'center']}
          gap={[12, 12, 12]}
          p={[[16, 20], [16, 20], [16, 20]]}
          r={[16, 16, 16]}
          max_w={[560, 560, 560]}
          border_width={1}
          border_style="solid"
          border_color="var(--line)"
          bg={['var(--white-100)', 'var(--white-100)', 'var(--white-100)']}
          className={styles.card}
      >
        <Icon
            src={tone.glyph}
            w={[18, 18, 18]}
            h={[18, 18, 18]}
            root_w={[32, 32, 32]}
            root_h={[32, 32, 32]}
            root_min_w={[32, 32, 32]}
            root_r={[999, 999, 999]}
            root_bg={[tone.fill, tone.fill, tone.fill]}
            stroke='var(--white-100)'
            aria-hidden
        />
        <Flex
            dir={['column', 'column', 'column']}
            gap={[4, 4, 4]}
        >
          <Text font={['body', 'body', 'body']}>{item.title}</Text>
          {item.description && <Text
              font={['caption', 'caption', 'caption']}
              color='var(--text-muted)'
          >{item.description}</Text>}
        </Flex>
        {item.action && <Button onClick={() => { item.action?.onClick(); onDismiss(); }}>{item.action.label}</Button>}
      </Flex>}
    </Flex>
  );
}
