'use client';
import { assetUrl, classes as cx, compose as composeEventHandlers, useMergedRefs, type WithRef } from '#core';
import { Flex, type Props as FlexProps } from '../../Flex';
import { Text } from '../../Text';
import { Icon } from '../../Icon/Icon';
import { Skeleton } from '../../Skeleton';
import { Input } from '../../Input';
import type { BaseProps as SelectBaseProps, SearchProps as SelectSearchProps } from '../Select.types';
import type { SelectController } from '../useSelect';
import { selectContent } from '../Select.content';
import arrowIcon from '#icons/controls/chevron-down.svg';
import styles from './SelectTrigger.module.scss';
export function SelectTrigger<T extends string>({
    select,
    font,
    search,
    loading,
    disabled,
    required,
    placeholder_color,
    hideChevron,
    ref,
    className,
    onKeyDown,
    'aria-invalid': ariaInvalid,
    ...triggerProps
}: WithRef<
    {
        select: SelectController<T>;
        font?: SelectBaseProps<T>['font'];
        search?: SelectSearchProps;
        loading: boolean;
        disabled?: boolean;
        required?: boolean;
        placeholder_color?: string;
        hideChevron?: boolean;
    } & Omit<FlexProps, 'children'>,
    HTMLElement
>) {
    const triggerRef = useMergedRefs(select.trigger.ref, ref);
    const accessibility = {
        ...select.trigger.accessibility,
        'aria-invalid': ariaInvalid ?? select.trigger.accessibility['aria-invalid'],
    };

    return (
        <Flex
            ref={triggerRef}
            align={['center', 'center', 'center']}
            justify={['space_between', 'space_between', 'space_between']}
            gap={[8, 8, 8]}
            className={cx(styles.SelectTrigger, className)}
            w={['100%', '100%', '100%']}
            h={search ? ['100%', '100%', '100%'] : undefined}
            role={search ? undefined : 'button'}
            tabIndex={search || disabled ? -1 : 0}
            id={search ? undefined : select.id}
            onKeyDown={composeEventHandlers(select.trigger.onKeyDown, onKeyDown)}
            {...(!search ? accessibility : {})}
            {...triggerProps}
            onClick={
                search
                    ? (event) => {
                          event.preventDefault();
                          if (!disabled) select.popup.change(true);
                      }
                    : triggerProps.onClick
            }
        >
            {search ? (
                <Input
                    ref={select.trigger.inputRef}
                    font={font}
                    id={select.id}
                    value={
                        select.popup.open
                            ? search.value
                            : (select.value.selectedOption?.label ??
                              (select.value.selectedOptions
                                  .map((option) => option.label)
                                  .join(', ') ||
                                  search.value))
                    }
                    onChange={(event) => {
                        search.onChange(event.currentTarget.value);
                        if (!select.popup.open) select.popup.change(true);
                    }}
                    placeholder={search.placeholder ?? select.trigger.accessibility['aria-label']}
                    {...accessibility}
                    aria-label={search.placeholder ?? select.trigger.accessibility['aria-label']}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-busy={loading || undefined}
                    aria-activedescendant={
                        select.popup.open &&
                        select.focus.index >= 0 &&
                        select.popup.options[select.focus.index]
                            ? `${select.id}-option-${select.focus.index}`
                            : undefined
                    }
                    autoComplete="off"
                    disabled={disabled}
                    required={required}
                    nativeValidation
                    error={select.feedback.error}
                    className={styles.SearchControl}
                    row_class_name={styles.SearchRow}
                    field={{ className: styles.TriggerText }}
                    w={['100%', '100%', '100%']}
                    h={['100%', '100%', '100%']}
                />
            ) : (
                <Flex
                    display={['flex', 'flex', 'flex']}
                    className={styles.TriggerContent}
                    style={{
                        color: select.feedback.inline.text
                            ? 'var(--error)'
                            : !select.value.hasValue
                              ? (placeholder_color ??
                                'var(--field-placeholder-color, var(--text-muted))')
                              : undefined,
                    }}
                >
                    <Flex
                        frontend={{
                            motion: {
                                animate: {
                                    change: {
                                        effect: 'fade',
                                        key: loading ? 'skeleton' : 'value',
                                        duration: 'fast',
                                    },
                                },
                            },
                        }}
                        w={['100%', null, null]}
                    >
                        {loading ? (
                            <Skeleton h={[16, null, null]} />
                        ) : select.feedback.inline.text ? (
                            <Text
                                as="div"
                                id={select.feedback.inline.id}
                                role="alert"
                                font={font ? [font, font, font] : ['body', 'body', 'body']}
                                color="inherit"
                                className={styles.TriggerText}
                            >
                                {select.feedback.error}
                            </Text>
                        ) : (
                            selectContent.render(
                                select.value.content,
                                styles.TriggerText,
                                font ? [font, font, font] : undefined,
                            )
                        )}
                    </Flex>
                </Flex>
            )}

            {!hideChevron && (
                <Icon
                    aria-hidden
                    src={assetUrl(arrowIcon)}
                    fill="transparent"
                    w={[16, 16, 16]}
                    h={[16, 16, 16]}
                    className={styles.Chevron}
                />
            )}
        </Flex>
    );
}
