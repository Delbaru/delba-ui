'use client';
import { assetUrl, stateProps } from '#core';
import { Flex } from '../../Flex';
import { Text } from '../../Text';
import { Icon } from '../../Icon/Icon';
import type { SelectController } from '../useSelect';
import { selectContent } from '../Select.content';
import checkIcon from '#icons/controls/check.svg';
import styles from './SelectOptions.module.scss';
import type { ScrollbarOptions } from '../../ScrollArea/scrollbar';
export function SelectOptions<T extends string>({
  select,
  multiple,
  scrollbar,
}: {
  select: SelectController<T>;
  multiple?: boolean;
  scrollbar?: ScrollbarOptions;
}) {
  return (
    <Flex
        ref={select.popup.ref}
        dir={['column', 'column', 'column']}
        id={select.popup.id}
        role="listbox"
        frontend={{
            scroll: {
                preset: 'default',
                axis: 'y',
                fade: false,
                scrollbar: {
                    gutter: 'auto',
                    ...scrollbar,
                },
            },
        }}
        className={styles.SelectOptions}
        data-scrolls={select.popup.scrolls || undefined}
        aria-hidden={!select.popup.open}
        aria-multiselectable={multiple || undefined}
        aria-activedescendant={
        select.popup.open && select.focus.index >= 0 && select.popup.options[select.focus.index]
          ? `${select.id}-option-${select.focus.index}`
          : undefined
      }
        data-smooth-scroll-ignore
        onWheelCapture={select.popup.events.onWheelCapture}
        onTouchMoveCapture={select.popup.events.onTouchMoveCapture}
    >
      {select.popup.items.map((item) => {
        if (item.type === 'group') {
          return (
            <Text
                key={item.key}
                as="div"
                font={['caption', 'caption', 'caption']}
                className={styles.GroupLabel}
                color="var(--text-muted)"
            >
              {item.label}
            </Text>
          );
        }

        const opt = item.option;
        const optionIndex = select.focus.indexOf(opt);
        const isSelected = select.value.isSelected(opt);
        const isFocused = optionIndex === select.focus.index;
        const optionContent = opt.children ?? opt.label;

        return (
          // Короткий зазор оставляет больше места переносимой подписи.
          <Flex
              key={item.key}
              ref={select.focus.ref(optionIndex)}
              align={['center', 'center', 'center']}
              justify={['space_between', 'space_between', 'space_between']}
              gap={[8, 8, 8]}
              id={`${select.id}-option-${optionIndex}`}
              role="option"
              aria-label={opt.label}
              aria-selected={isSelected}
              className={styles.Option}
              {...stateProps(isSelected && 'selected', isFocused && 'focused')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select.value.select(opt)}
              onMouseEnter={() => select.focus.set(optionIndex)}
          >
            {/* Строка — сам option; галочка только помечает его состояние. */}
            {multiple && (
              <Flex
                  aria-hidden
                  className={styles.OptionCheck}
                  align={['center', 'center', 'center']}
                  justify={['center', 'center', 'center']}
                  w={[16, 16, 16]}
                  h={[16, 16, 16]}
                  r={[4, 4, 4]}
              >
                <Icon
                    aria-hidden
                    src={assetUrl(checkIcon)}
                    fill="currentColor"
                    w={[12, 12, 12]}
                    h={[12, 12, 12]}
                    className={styles.OptionCheckIcon}
                />
              </Flex>
            )}

            <Flex
                display={['flex', 'flex', 'flex']}
                className={styles.OptionContent}
            >
              {selectContent.render(optionContent, styles.OptionLabel)}
            </Flex>
          </Flex>
        );
      })}
    </Flex>
  );
}
