import type { Props, ChangeAnimate as RichTextChangeAnimate } from './LexicalText.types';

export const DEFAULT_LEXICAL_TEXT_VARIANT = ['default', 'default', 'default'] as const;
export const DEFAULT_LEXICAL_TEXT_LINKS = 'active';

export function resolveRichTextSequence(
  content: Props['content'],
  animate: NonNullable<NonNullable<Props['frontend']>['motion']>['animate'],
): RichTextChangeAnimate | undefined {
  if (content && typeof content === 'object') return undefined;
  const change = animate?.change;
  if (!change || (change.effect !== 'text_slide' && change.effect !== 'text_clip')) return undefined;
  if (!Array.isArray(change.steps) || typeof change.current_step !== 'number') return undefined;
  return change;
}
