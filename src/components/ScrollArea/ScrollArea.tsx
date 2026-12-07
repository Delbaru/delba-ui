'use client';

import type { WithRef } from '#core';
import type { Options as ScrollOptions } from '#core/Scroll';
import { Flex } from '../Flex';
import { DEFAULT_SCROLL_AXIS } from './ScrollArea.config';
import type { Props } from './ScrollArea.types';

/** Сам узел прокрутки: ref и DOM-события относятся к viewport. Заголовок и footer размещаются снаружи. */
export function ScrollArea({
    axis = DEFAULT_SCROLL_AXIS, fade = false, scrollbar, frontend, ...props
}: WithRef<Props, HTMLDivElement>) {
    const scroll: ScrollOptions = frontend?.scroll ?? { preset: 'default' as const, axis, fade };
    const settings = scroll.preset === 'smooth' && scroll.target === 'window'
        ? scroll
        : { ...scroll, scrollbar: scrollbar ?? scroll.scrollbar };
    return <Flex
        {...props}
        frontend={{ ...frontend, scroll: settings }}
    />;
}
