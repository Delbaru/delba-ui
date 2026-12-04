import type { Responsive } from '#core';

export interface Props {
  /** Ширина полосы. По умолчанию во всю доступную. */
  w?: Responsive<number | string>;
  /** Высота одной полосы; по умолчанию 16. */
  h?: Responsive<number | string>;
  r?: Responsive<number>;
  /** Число полос; последняя строка абзаца короче остальных. */
  rows?: number;
  gap?: Responsive<number>;
  className?: string;
}
