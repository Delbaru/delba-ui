import type { Props as FlexProps } from '../Flex';

export type Props = Omit<FlexProps,
  | 'as' | 'href' | 'target' | 'rel' | 'download'
  | 'newTab' | 'nofollow' | 'noreferrer'
>;
