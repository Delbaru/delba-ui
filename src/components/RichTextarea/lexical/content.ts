import { $createParagraphNode, $createTextNode, $getRoot, $getSelection, $isRangeSelection, type LexicalEditor } from 'lexical';

import type { LexicalTextareaChangePayload, LexicalTextareaContent, LexicalTextareaVariable } from '../types';
import { $createVariableNode, type VariableNodePayload } from './VariableNode/VariableNode';
import { findVariableTokenMatch } from './variables';
import { isHtmlString, parseHtmlContent } from './contentHtml';

// Метка для программной подстановки контента (синхронизация пропа `content`,
// setContent, reset). Такие апдейты не должны прилетать в `onChange` как
// «правка пользователя» — иначе родитель ошибочно помечает значение кастомным.
export const PROGRAMMATIC_CONTENT_TAG = 'socrat-programmatic-content';

function hasSerializedContent(
  content: LexicalTextareaContent | string | undefined
): content is LexicalTextareaContent {
  return Boolean(content && typeof content === 'object' && content.root?.children);
}

export function buildChangePayload(
  editorState: ReturnType<LexicalEditor['getEditorState']>
): LexicalTextareaChangePayload {
  const json: LexicalTextareaContent = editorState.toJSON();
  const plainText = editorState.read(() => $getRoot().getTextContent()).replace(/\u00a0/g, ' ');
  const normalizedText = plainText.trim();

  return {
    json,
    plainText,
    characters: normalizedText.length,
    isEmpty: !normalizedText,
  };
}

export function getEditorContentSignature(editor: LexicalEditor): string {
  return JSON.stringify(editor.getEditorState().toJSON());
}

function normalizeTemplateContent(content: string): string[] {
  const normalized = content.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  return lines.length > 0 ? lines : [''];
}

function appendTemplateLine(line: string, variableLookup: Map<string, LexicalTextareaVariable>) {
  const paragraph = $createParagraphNode();
  let lastIndex = 0;
  let match = findVariableTokenMatch(line, variableLookup, lastIndex);

  while (match) {
    const leading = line.slice(lastIndex, match.startOffset);

    if (leading) {
      paragraph.append($createTextNode(leading));
    }

    paragraph.append($createVariableNode(match.variable));

    lastIndex = match.endOffset;
    match = findVariableTokenMatch(line, variableLookup, lastIndex);
  }

  const trailing = line.slice(lastIndex);

  if (trailing) {
    paragraph.append($createTextNode(trailing));
  }

  if (paragraph.getChildrenSize() === 0) {
    paragraph.append($createTextNode(''));
  }

  $getRoot().append(paragraph);
}

export function applyContentToEditor(
  editor: LexicalEditor,
  content: LexicalTextareaContent | string | undefined,
  variableLookup: Map<string, LexicalTextareaVariable>
) {
  if (typeof content === 'string') {
    editor.update(
      () => {
        const root = $getRoot();
        root.clear();

        if (isHtmlString(content)) {
          const paragraphs = parseHtmlContent(content, variableLookup);

          if (paragraphs.length > 0) {
            paragraphs.forEach((paragraph) => root.append(paragraph));
          }
        } else {
          normalizeTemplateContent(content).forEach((line) => {
            appendTemplateLine(line, variableLookup);
          });
        }

        if (root.getChildrenSize() === 0) {
          root.append($createParagraphNode());
        }

        root.selectEnd();
      },
      { discrete: true, tag: PROGRAMMATIC_CONTENT_TAG }
    );

    return;
  }

  if (hasSerializedContent(content)) {
    const nextState = editor.parseEditorState(JSON.stringify(content));
    editor.setEditorState(nextState, { tag: PROGRAMMATIC_CONTENT_TAG });
    return;
  }

  editor.update(
    () => {
      const root = $getRoot();
      root.clear();
      root.append($createParagraphNode());
      root.selectEnd();
    },
    { discrete: true, tag: PROGRAMMATIC_CONTENT_TAG }
  );
}

export function insertVariableAtSelection(variable: VariableNodePayload) {
  const selection = $getSelection();
  const variableNode = $createVariableNode(variable);
  const trailingSpace = $createTextNode(' ');

  if ($isRangeSelection(selection)) {
    selection.insertNodes([variableNode, trailingSpace]);
    return;
  }

  const paragraph = $createParagraphNode();
  paragraph.append(variableNode, trailingSpace);
  $getRoot().append(paragraph);
  paragraph.selectEnd();
}
