import type { Props as ButtonProps } from '../../Button';
import type { Props as FlexProps } from '../../Flex';

export const ACCORDION_ITEM_DEFAULTS = {
  dir: ['column', 'column', 'column'],
  trigger: {
    w: ['100%', '100%', '100%'],
    justify: ['space_between', 'space_between', 'space_between'],
    text_align: ['start', 'start', 'start'],
  },
} as const satisfies Pick<FlexProps, 'dir'> & {
  trigger: Pick<ButtonProps, 'w' | 'justify' | 'text_align'>;
};
