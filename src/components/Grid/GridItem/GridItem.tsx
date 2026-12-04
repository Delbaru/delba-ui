'use client';

import type { WithRef } from '#core';
import { MotionLayers } from '#core/Motion';
import { useGridItem } from './GridItem.model';
import type { Props } from './GridItem.types';

export function GridItem(props: WithRef<Props, HTMLDivElement>) {
    const { root, effects, children } = useGridItem(props);

    return (
        <div {...root}>
            {root.dangerouslySetInnerHTML == null ? (
                <>
                    {children}
                    <MotionLayers effects={effects} />
                </>
            ) : children}
        </div>
    );
}
