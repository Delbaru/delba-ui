'use client';

import type { WithRef } from '#core';
import { ElementFrame, ElementScope, type PopupBinding } from '#core/Element';
import { MotionLayers } from '#core/Motion';
import type { Props } from '../Flex.types';
import { useFlexSurface } from './FlexSurface.model';

/** Shared Flex host for components that draw or supply their own popup. */
export function FlexSurface({ popupBinding, ...props }: WithRef<Props, HTMLElement> & { popupBinding?: PopupBinding }) {
    const flex = useFlexSurface(props, popupBinding);
    const Host = flex.host;

    return (
        <ElementFrame {...flex.frame}>
            {active => (
                <Host {...flex.root(active)}>
                    {flex.html ? undefined : (
                        <>
                            <ElementScope scope={flex.scope}>{flex.children}</ElementScope>
                            <MotionLayers effects={flex.effects} />
                        </>
                    )}
                </Host>
            )}
        </ElementFrame>
    );
}
