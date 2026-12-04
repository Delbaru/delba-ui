import type { ReactNode } from 'react';

/** Visual status of a completed action. */
export type Tone = 'success' | 'warning' | 'error' | 'info';

export type Action = { label: string; onClick(): void };

export interface Options {
  /** Short result of the action. */
  title: string;
  /** Optional application presentation; title remains the readable fallback. */
  content?: ReactNode;
  /** Optional detail below the title. */
  description?: string;
  /** Status icon and color; defaults to success. */
  tone?: Tone;
  /** Milliseconds before closing begins; defaults to 4000. */
  durationMs?: number;
  /** Optional reaction to a completed action, such as Undo. */
  action?: Action;
}

export type Item = Options & { id: string; open: boolean };
export type Api = { show: (options: Options) => void };
