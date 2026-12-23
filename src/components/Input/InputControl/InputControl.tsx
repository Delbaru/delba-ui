'use client';

import type { MouseEvent, ReactNode } from 'react';
import { classes as cx, preserveFocus } from '#core';
import { Flex } from '../../Flex';
import { Text } from '../../Text';
import type { useInput } from '../Input.model';
import { InputValue } from './InputValue/InputValue';
import { InputPhoneMask } from './InputPhoneMask/InputPhoneMask';
import { InputInlineError } from './InputInlineError/InputInlineError';
import styles from './InputControl.module.scss';

export type InputValueProps = Pick<ReturnType<typeof useInput>, 'control' | 'decoration'>;

interface InputControlProps extends InputValueProps {
    start?: ReactNode;
    end?: ReactNode;
    children?: ReactNode;
}

function preserveInputFocus(event: MouseEvent<HTMLElement>) {
    const owner = event.currentTarget.ownerDocument.defaultView;
    if (!owner || !(event.target instanceof owner.Element)) return;
    if (!event.currentTarget.contains(event.target)) return;
    if (event.target.closest('[data-input-action="true"]')) return;
    if (event.target instanceof owner.HTMLInputElement) return;
    preserveFocus(event);
}

export function InputControl({ control, decoration, start, end, children }: InputControlProps) {
    return (
        <Flex
            {...control.appearance}
            className={cx(styles.InputControl, control.appearance.className)}
            position="relative"
            min_w={0}
            ref={control.rowRef}
            dir="row"
            align="center"
            data-phone-prefix={Boolean(decoration.phone) || undefined}
            data-inline-error={control.feedback.text ? 'true' : undefined}
            onMouseDown={preserveInputFocus}
            onClick={control.onClick}
            onBlur={control.onBlur}
            frontend={control.overflowText ? {
                popup: {
                    preset: 'tooltip',
                    text: control.overflowText,
                    position: 'bottom',
                    gap: 8,
                    on: 'hover',
                },
            } : undefined}
        >
            {start != null && <Flex data-input-action="true">{start}</Flex>}

            {decoration.phone && (
                <Text
                    font="inherit"
                    className={styles.phonePrefix}
                    mr={8}
                >
                    {decoration.phone.dial}
                </Text>
            )}

            <Flex
                className={styles.fieldSlot}
                position="relative"
                min_w={0}
                align="stretch"
            >
                {decoration.phone && decoration.empty && !control.loading && (
                    <InputPhoneMask format={decoration.phone} />
                )}

                <Flex
                    frontend={{
                        motion: {
                            animate: {
                                change: {
                                    effect: 'fade',
                                    key: control.loading ? 'skeleton' : 'value',
                                    duration: 'fast',
                                },
                            },
                        },
                    }}
                    w="100%"
                    align="stretch"
                >
                    <InputValue
                        control={control}
                        decoration={decoration}
                    />
                </Flex>

                <InputInlineError
                    message={control.feedback.text}
                    id={control.feedback.id}
                />
            </Flex>

            {end != null && <Flex data-input-action="true">{end}</Flex>}
            {children}
        </Flex>
    );
}
