'use client';

import { classes as cx } from '#core';
import { Flex } from '../../Flex';
import { Skeleton } from '../../Skeleton';
import { Text } from '../../Text';
import type { useTextarea } from '../Textarea.model';
import styles from './TextareaControl.module.scss';

export function TextareaControl({
    control,
}: {
    control: ReturnType<typeof useTextarea>['control'];
}) {
    return (
        <Flex
            {...control.appearance}
            className={cx(styles.TextareaControl, control.appearance.className)}
            position={['relative', 'relative', 'relative']}
            dir={[control.layout, control.layout, control.layout]}
            gap={control.gap}
            align={
                control.layout === 'row'
                    ? ['center', 'center', 'center']
                    : ['stretch', 'stretch', 'stretch']
            }
            data-has-counter={
                (control.counter.visible && control.counter.placement === 'inside') || undefined
            }
            data-inline-error={control.feedback.text ? 'true' : undefined}
            role="presentation"
            onClick={control.focus}
        >
            <Flex
                w={control.layout === 'column' ? ['100%', '100%', '100%'] : undefined}
                grow={control.layout === 'row' ? [1, 1, 1] : undefined}
                min_w={[0, 0, 0]}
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
            >
                {control.loading ? (
                    <Skeleton
                        rows={control.rows}
                        h={[16, 16, 16]}
                    />
                ) : (
                    <textarea
                        {...control.native}
                        ref={control.ref}
                        className={cx(styles.field, control.fieldStyle?.className)}
                        style={{
                            ...(control.auto_grow
                                ? { maxHeight: '40vh', overflowY: 'auto' }
                                : undefined),
                            ...control.fieldStyle?.style,
                        }}
                    />
                )}
            </Flex>

            {control.slots?.attachments}

            {control.slots?.actions && (
                <Flex
                    justify={['end', 'end', 'end']}
                    align={['center', 'center', 'center']}
                    gap={[4, 4, 4]}
                >
                    {control.slots.actions}
                </Flex>
            )}

            {control.feedback.text && (
                <Text
                    font="inherit"
                    id={control.feedback.id}
                    role="alert"
                    className={styles.inlineError}
                >
                    {control.feedback.text}
                </Text>
            )}

            {control.counter.visible && control.counter.placement === 'inside' && (
                <Text
                    font="inherit"
                    aria-live="polite"
                    className={styles.counter}
                >
                    {control.counter.text}
                </Text>
            )}
        </Flex>
    );
}
