'use client';

import { useMemo } from 'react';
import { Button } from '../../Button';
import { Flex } from '../../Flex';
import { Icon } from '../../Icon/Icon';
import { Text } from '../../Text';
import { assetUrl, classes as cx } from '#core';
import infoIcon from '#icons/controls/info.svg';
import { ChoiceInfoTooltip } from '../ChoiceInfoTooltip/ChoiceInfoTooltip';
import type { Item as ChoiceButtonsItem, Props } from '../ChoiceButtons.types';
import styles from './ChoiceButton.module.scss';

type ChoiceButtonProps<T extends string> = Pick<Props<T>,
  'disabled' | 'item_class_name' | 'button_class_name' | 'text_class_name' | 'info_class_name' | 'tooltip_class_name'
> & { item: ChoiceButtonsItem<T>; selected: boolean; select: (item: ChoiceButtonsItem<T>) => void };

/** One desktop option; CSS owns hover while the group owns selection. */
export function ChoiceButton<T extends string>({
  item, selected, select, disabled,
  item_class_name, button_class_name, text_class_name, info_class_name = '', tooltip_class_name = '',
}: ChoiceButtonProps<T>) {
  const description = item.description;
  const tooltip = useMemo(() => description
    ? <ChoiceInfoTooltip
        description={description}
        className={tooltip_class_name}
    />
    : undefined, [description, tooltip_class_name]);

  return (
    <Flex
        w={['100%', null, null]}
        className={cx(styles.ChoiceButton, item_class_name)}
    >
      <Button
          h={[48, null, null]}
          w={['100%', null, null]}
          r={[12, null, null]}
          type="button"
          disabled={disabled}
          state={selected ? 'active' : undefined}
          aria-pressed={selected}
          aria-description={description}
          frontend={tooltip
              ? {
                  popup: {
                      preset: 'tooltip',
                      text: tooltip,
                      position: 'bottom',
                      gap: 8,
                      surface: false,
                  },
              }
              : undefined}
          onClick={() => select(item)}
          className={cx(styles.button, button_class_name)}
      >
        <Flex
            dir={['row', null, null]}
            align={['center', null, null]}
            gap={[8, null, null]}
        >
          <Text
              font={['body', null, null]}
              color="var(--text-muted)"
              className={cx(styles.label, text_class_name)}
          >
            {item.label}
          </Text>
          {description && (
            <Icon
                src={assetUrl(infoIcon)}
                w={[20, null, null]}
                h={[20, null, null]}
                stroke_width={[1.25, null, null]}
                aria-hidden="true"
                className={cx(styles.info, info_class_name)}
            />
          )}
        </Flex>
      </Button>
    </Flex>
  );
}
