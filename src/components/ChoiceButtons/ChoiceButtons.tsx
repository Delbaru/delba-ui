'use client';

import { classes as cx } from '#core';
import { Select } from '../Select';
import { TabTrack } from '../TabTrack';
import { ChoiceButton } from './ChoiceButton/ChoiceButton';
import { useChoiceButtons } from './ChoiceButtons.model';
import type { Props } from './ChoiceButtons.types';
import styles from './ChoiceButtons.module.scss';

export type { Item, Props } from './ChoiceButtons.types';

export function ChoiceButtons<T extends string = string>(props: Props<T>) {
    const choices = useChoiceButtons(props);
    const {
        frontend,
        items,
        className,
        item_class_name,
        button_class_name,
        text_class_name,
        info_class_name,
        tooltip_class_name
    } = props;
    const motion = { frontend };

    return (
        <>
            <TabTrack
                {...choices.desktop}
                {...motion}
                value={choices.selectedValue}
                thumb='primary'
                dir={['row', null, null]}
                align={['center', null, null]}
                p={[4, null, null]}
                r={[12, null, null]}
                bg={['var(--background)', 'var(--background)', 'var(--background)']}
                className={cx(styles.ChoiceButtons, className)}
                hide={[false, true, true]}
            >
                {items.map(item => (
                  <ChoiceButton
                      key={item.value}
                      item={item}
                      selected={item.value === choices.selectedValue}
                      select={choices.selectItem}
                      disabled={choices.disabled}
                      item_class_name={item_class_name}
                      button_class_name={button_class_name}
                      text_class_name={text_class_name}
                      info_class_name={info_class_name}
                      tooltip_class_name={tooltip_class_name}
                  />
                ))}
            </TabTrack>

            <Select
                {...choices.mobile}
                {...motion}
                className={styles.ChoiceButtons}
                hide={[true, false, false]}
            />
        </>
    );
}
