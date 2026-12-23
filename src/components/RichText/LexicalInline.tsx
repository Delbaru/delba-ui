import type { CSSProperties, ReactNode } from 'react';
import { bindShortWords } from '../Text/nonBreaking';
import type { LexicalTextNode, LexicalVariableNode } from './LexicalNodes';

function parseInlineStyle(styleText?: string): CSSProperties | undefined {
  if (!styleText) {
    return undefined;
  }

  const styleEntries = styleText
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => entry.split(':'))
    .filter(
      (entry): entry is [string, string] =>
        entry.length >= 2 && Boolean(entry[0]?.trim()) && Boolean(entry[1]?.trim()),
    );

  if (styleEntries.length === 0) {
    return undefined;
  }

  return styleEntries.reduce<CSSProperties>((accumulator, [rawProperty, rawValue]) => {
    const propertyName = rawProperty
      .trim()
      .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    const propertyValue = rawValue.trim();

    if (!propertyName || !propertyValue) {
      return accumulator;
    }

    return {
      ...accumulator,
      [propertyName]: propertyValue,
    };
  }, {});
}

export function renderTextNode(node: LexicalTextNode, key: string): ReactNode {
  const { format = 0 } = node;
  // Тот же перенос коротких слов, что у Text: текст из CMS иначе оставляет «и» висеть в конце строки.
  const text = bindShortWords(node.text);

  // Lexical format flags: 1=bold, 2=italic, 4=strikethrough, 8=underline, etc.
  const isBold = (format & 1) !== 0;
  const isItalic = (format & 2) !== 0;
  const isStrikethrough = (format & 4) !== 0;
  const isUnderline = (format & 8) !== 0;
  const isCode = (format & 16) !== 0;
  const inlineStyle = parseInlineStyle(node.style);

  let content: ReactNode = inlineStyle ? (
    <span
        key={`${key}-text`}
        style={inlineStyle}
    >{text}</span>
  ) : (
    text
  );

  if (isCode) content = <code key={key}>{content}</code>;
  if (isUnderline) content = <u key={key}>{content}</u>;
  if (isStrikethrough) content = <s key={key}>{content}</s>;
  if (isItalic) content = <em key={key}>{content}</em>;
  if (isBold) content = <strong key={key}>{content}</strong>;

  return content;
}

export function renderVariableNode(node: LexicalVariableNode, key: string, styles: Record<string, string>): ReactNode {
  return (
    <span
        key={key}
        className={styles.variableChip}
        style={
        node.color
          ? ({ ['--rich-text-variable-color' as string]: node.color } as CSSProperties)
          : undefined
      }
        data-variable-key={node.variableKey}
    >
      {node.label ?? node.text}
    </span>
  );
}
