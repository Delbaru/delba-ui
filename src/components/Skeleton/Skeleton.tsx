'use client';

import { Flex } from '../Flex';
import { useSkeleton } from './Skeleton.model';
import type { Props } from './Skeleton.types';
export type { Props } from './Skeleton.types';

export function Skeleton(props: Props) {
    const skeleton = useSkeleton(props);
    return (
        <Flex {...skeleton.root}>
            {skeleton.stripes.map((stripe, index) => <Flex
                key={index}
                {...stripe}
            />)}
        </Flex>
    );
}
