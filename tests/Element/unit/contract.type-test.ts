import { useElement } from '../../../src/core/Element';
import type { Props as FlexProps } from '../../../src/components/Flex';

export const appearance: FlexProps = { frontend: { motion: { animate: {
        appearance: { when: 'in_view', effect: 'up' },
        hover: { effect: 'transform', scale: 1.02 },
        idle: { effect: 'glow' },
    } },  } };
export const change: FlexProps = { frontend: { motion: { animate: {
        change: { effect: 'fade', key: 'details', duration: 'fast' },
        hover: { effect: 'rise' },
    } },  } };
// @ts-expect-error legacy when belongs inside appearance or is replaced by change
export const legacy: FlexProps = { frontend: { motion: { animate: { when: 'load', effect: 'fade' } },  } };
// @ts-expect-error appearance and keyed change own the same animation surface
export const conflicting: FlexProps = { frontend: { motion: { animate: { appearance: { when: 'load', effect: 'fade' }, change: { effect: 'fade', key: 'next' } } },  } };


export function useSvgContract() {
    return useElement<SVGSVGElement>({
        ref: node => { node?.getBBox(); },
        motion: { animate: { appearance: { when: 'in_view', effect: 'fade' } } },
        events: [{ handlers: { onMouseEnter: event => { event.currentTarget.getBBox(); } } }],
    });
}
