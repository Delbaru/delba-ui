export interface TextClipOptions {
  steps: string[];
  current_step: number;
  /** Seconds or a timing name. */
  duration?: MotionTime;
  clip_height?: string;
}
import type { MotionTime } from '../../../../core/base/timing';
