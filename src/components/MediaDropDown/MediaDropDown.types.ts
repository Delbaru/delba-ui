import type { CSSProperties } from 'react';
import type { MediaType } from './lib/media-type';

export type SelectionSource = 'file' | 'link';

export type Selection = {
  type: MediaType;
  source: SelectionSource;
  label: string;
  src?: string;
  fileName?: string;
  mimeType?: string;
  link?: string;
};

/** tabs выбирает тип вручную; dropzone определяет его по файлу или ссылке. */
export type Variant = 'tabs' | 'dropzone';

export interface Props {
  className?: string;
  style?: CSSProperties;
  /** Вид выбора медиа. По умолчанию tabs. */
  variant?: Variant;
  /** Тип медиа (только для `variant='tabs'`: вкладкой его выбирают). В `dropzone` — из файла. */
  value?: MediaType;
  defaultValue?: MediaType;
  onChange?: (value: MediaType) => void;
  onFileSelect?: (files: FileList | null) => void;
  selectedItem?: Selection | null;
  defaultSelectedItem?: Selection | null;
  onSelectedItemChange?: (value: Selection | null) => void;
  onPreview?: (value: Selection) => void;
  linkValue?: string;
  onLinkChange?: (value: string) => void;
  onLinkSubmit?: (value: string) => void;
  /** Заголовок дроп-зоны (`variant='dropzone'`). */
  dropTitle?: string;
  /** Подсказка дроп-зоны после разделителя «·» (`variant='dropzone'`). */
  dropHint?: string;
  /** Подсказка поля ссылки (`variant='dropzone'`). */
  linkPlaceholder?: string;
  /** Подпись кнопки подтверждения ссылки (`variant='dropzone'`). */
  linkSubmitLabel?: string;
  disabled?: boolean;
}
