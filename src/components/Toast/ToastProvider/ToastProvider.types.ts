import type { ReactNode } from 'react';
import type { Options as ToastOptions } from '../Toast.types';
import type { Props as FlexProps } from '../../Flex';

export interface Props {
  /** Application content sharing this notification queue. */
  children: ReactNode;
  /** Project viewport marker/placement. The provider retains queue and portal ownership. */
  className?: string;
  /** Style the existing portal viewport through public layout props. */
  viewport?: Pick<FlexProps, 'right' | 'left' | 'top' | 'bottom' | 'align' | 'z_index' | 'gap' | 'p' | 'max_w'>;
  /** Project card body; the library retains enter/exit, limits and timer cleanup. */
  renderToast?: (options: ToastOptions, dismiss: () => void) => ReactNode;
}
