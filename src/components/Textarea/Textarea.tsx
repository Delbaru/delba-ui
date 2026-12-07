'use client';
import type { WithRef } from '#core';
import { Flex } from '../Flex';
import { Text } from '../Text';
import { TextareaControl } from './TextareaControl/TextareaControl';
import { useTextarea } from './Textarea.model';
import type { Props } from './Textarea.types';
export type { Props } from './Textarea.types';
export function Textarea(props: WithRef<Props, HTMLTextAreaElement>) {
    const textarea = useTextarea(props);
    return (
        <Flex
            {...textarea.layout}
            dir={['column', 'column', 'column']}
            gap={[8, 4, 8]}
        >
            {textarea.label && (
                <Flex
                    dir={['row', 'row', 'row']}
                    gap={[4, 4, 4]}
                >
                    <Text
                        font="inherit"
                        as="label"
                        htmlFor={textarea.label.htmlFor}
                        color={textarea.label.color}
                    >
                        {textarea.label.text}
                    </Text>

                    {textarea.label.required && (
                        <Text
                            font="inherit"
                            as="span"
                            aria-hidden="true"
                        >
                            *
                        </Text>
                    )}
                </Flex>
            )}

            <TextareaControl control={textarea.control} />

            {textarea.counter.visible && textarea.counter.placement === 'below' && (
                <Text
                    font="inherit"
                    text_align={['right', 'right', 'right']}
                    w={['100%', '100%', '100%']}
                    aria-live="polite"
                >
                    {textarea.counter.text}
                </Text>
            )}

            {textarea.error.text && (
                <Text
                    font="inherit"
                    id={textarea.error.id}
                    role={textarea.error.role}
                    className={textarea.error.className}
                >
                    {textarea.error.text}
                </Text>
            )}

            {textarea.comment.text && (
                <Text
                    font="inherit"
                    id={textarea.comment.id}
                    pl={textarea.comment.paddingLeft}
                >
                    {textarea.comment.text}
                </Text>
            )}
        </Flex>
    );
}
