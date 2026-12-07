'use client';

import { ElementFrame } from '#core/Element';
import { MotionLayers } from '#core/Motion';
import type { WithRef } from '#core';
import { useButton } from './Button.model';
import type { Props } from './Button.types';

export function Button(props: WithRef<Props, HTMLElement>) {
    const { host: Host, root, collapse, popup, effects, children } = useButton(props);

    return (
        <ElementFrame
            collapse={collapse}
            popup={popup}
        >
            <Host {...root}>
                <MotionLayers effects={effects} />
                {children}
            </Host>
        </ElementFrame>
    );
}
