import type { box as BoxContract } from '../../core/layout/box';

import { UI_MESSAGES, formatUiMessage } from '../../core/base/messages';
import type { LexicalTextareaChangePayload, LexicalTextareaVariable } from './types';

export const NO_VARIABLES: LexicalTextareaVariable[] = [];
export const DEFAULT_EDITOR_VARIANT = 'style-1';
export const DEFAULT_EDITOR_PLACEHOLDER_COLOR = 'var(--field-placeholder-color, var(--text-muted))';

/** Layout of the painted editor field, distinct from the outer label/feedback composition. */
const FIELD_LAYOUT = new Set<keyof BoxContract.Props>([
  'p', 'pt', 'pr', 'pb', 'pl', 'm', 'mt', 'mr', 'mb', 'ml',
  'r', 'tlr', 'trr', 'brr', 'blr', 'tlr', 'trr', 'brr', 'blr',
  'border', 'border_color', 'border_style', 'border_width', 'border_top', 'border_right', 'border_bottom', 'border_left',
  'w', 'min_w', 'max_w', 'h', 'min_h', 'max_h', 'bg',
]);

export function editorLayout(layout: BoxContract.Props): { field: BoxContract.Props; root: BoxContract.Props } {
  const field: Record<string, unknown> = {};
  const root: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(layout)) {
    (FIELD_LAYOUT.has(key as keyof BoxContract.Props) ? field : root)[key] = value;
  }
  return { field: field as BoxContract.Props, root: root as BoxContract.Props };
}

export interface EditorValidationOptions {
  required?: boolean;
  emptyMessage: string;
  minLength?: number;
  maxLength?: number;
  validate?: (payload: LexicalTextareaChangePayload) => string | undefined;
}

/** Required, length and custom validation share the same document snapshot. */
export function validateEditorContent(payload: LexicalTextareaChangePayload, rules: EditorValidationOptions): string | undefined {
  if (rules.required && payload.isEmpty) return rules.emptyMessage;
  if (!payload.isEmpty && rules.minLength != null && payload.characters < rules.minLength) {
    return formatUiMessage(UI_MESSAGES.richTextarea.minLength, { min: rules.minLength });
  }
  if (rules.maxLength != null && payload.characters > rules.maxLength) {
    return formatUiMessage(UI_MESSAGES.richTextarea.maxLength, { max: rules.maxLength });
  }
  return rules.validate?.(payload);
}
