import type { ReactNode } from 'react';

export interface Props {
  children: ReactNode;
}

export type PresentModalOptions = {
  onClose?: () => void;
  stackBehavior?: 'stack' | 'replace';
};
