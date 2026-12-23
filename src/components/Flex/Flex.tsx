'use client';

import type { WithRef } from '#core';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import { usePopupBinding } from '../../core/Popup/Element';
import { FlexSurface } from './FlexSurface';
import type { Props } from './Flex.types';
export type { Props } from './Flex.types';

export function Flex(props: WithRef<Props, HTMLElement>) {
    const collapse = resolveCollapseOptions(props.frontend?.collapse);
    const popupBinding = usePopupBinding(collapse?.open === false ? undefined : props.frontend?.popup);
    return (
        <FlexSurface
            {...props}
            popupBinding={popupBinding}
        />
    );
}
