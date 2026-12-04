import type { SVGProps } from 'react';
import './MixedMark.module.scss';

export function MixedMark(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 24 24"
        >
            <rect
                x="4"
                y="10"
                width="16"
                height="4"
                rx="1"
            />
        </svg>
    );
}
