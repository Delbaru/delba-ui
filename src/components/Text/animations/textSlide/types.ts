import type { MotionTime } from '../../../../core/base/timing';

export interface TextSlideOptions {
  steps?: string[];
  current_step?: number;
  /** Seconds or a timing name in object and tuple forms. */
  duration?: MotionTime;
  line_height?: string;
  hover_color?: string;
  /** 'swap' — слайд-своп значения при его смене (старое уезжает вверх, новое въезжает снизу). */
  mode?: 'swap';
  /** Сменять только различающиеся символы (по умолчанию) или весь текст, включая совпадающие буквы. */
  by?: 'character' | 'text';
}
