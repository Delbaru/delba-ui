import { $createParagraphNode, $createTextNode } from 'lexical';
import type { LexicalTextareaVariable } from '../types';
import { $createVariableNode } from './VariableNode/VariableNode';
import { findVariableTokenMatch } from './variables';

type TextFormats = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

function createFormattedTextNode(text: string, formats: TextFormats = {}) {
  const textNode = $createTextNode(text);

  if (formats.bold) {
    textNode.toggleFormat('bold');
  }

  if (formats.italic) {
    textNode.toggleFormat('italic');
  }

  if (formats.underline) {
    textNode.toggleFormat('underline');
  }

  return textNode;
}

function appendFormattedText(
  paragraph: ReturnType<typeof $createParagraphNode>,
  text: string,
  variableLookup: Map<string, LexicalTextareaVariable>,
  formats: TextFormats = {}
) {
  let lastIndex = 0;
  let match = findVariableTokenMatch(text, variableLookup, lastIndex);

  while (match) {
    const leading = text.slice(lastIndex, match.startOffset);

    if (leading) {
      paragraph.append(createFormattedTextNode(leading, formats));
    }

    paragraph.append($createVariableNode(match.variable));
    lastIndex = match.endOffset;
    match = findVariableTokenMatch(text, variableLookup, lastIndex);
  }

  const trailing = text.slice(lastIndex);

  if (trailing) {
    paragraph.append(createFormattedTextNode(trailing, formats));
  }
}

export function isHtmlString(content: string) {
  return /<\s*\/?.+?>/.test(content);
}

export function parseHtmlContent(content: string, variableLookup: Map<string, LexicalTextareaVariable>) {
  const parser = new DOMParser();
  const parsedDocument = parser.parseFromString(`<div>${content}</div>`, 'text/html');
  const wrapper = parsedDocument.body.firstElementChild;
  const paragraphs: ReturnType<typeof $createParagraphNode>[] = [];

  if (!wrapper) {
    return paragraphs;
  }

  let currentParagraph = $createParagraphNode();

  const flushParagraph = () => {
    if (currentParagraph.getChildrenSize() === 0) {
      currentParagraph.append($createTextNode(''));
    }

    paragraphs.push(currentParagraph);
    currentParagraph = $createParagraphNode();
  };

  const walkNode = (node: Node, formats: TextFormats = {}) => {
    if (node.nodeType === Node.TEXT_NODE) {
      // Перенос строки (\n) внутри текста — это отдельный абзац, а не мягкий
      // перенос. Так каждая строка инструкции становится своим <p>, и тройной
      // клик нативно выделяет одну строку, а не весь блок.
      const segments = (node.textContent ?? '').split('\n');

      segments.forEach((segment, index) => {
        if (index > 0) {
          flushParagraph();
        }

        if (segment) {
          appendFormattedText(currentParagraph, segment, variableLookup, formats);
        }
      });

      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const element = node as HTMLElement;
    const tagName = element.tagName.toLowerCase();
    const nextFormats = { ...formats };

    if (tagName === 'b' || tagName === 'strong') {
      nextFormats.bold = true;
    }

    if (tagName === 'i' || tagName === 'em') {
      nextFormats.italic = true;
    }

    if (tagName === 'u') {
      nextFormats.underline = true;
    }

    if (tagName === 'br') {
      flushParagraph();
      return;
    }

    if (tagName === 'p' || tagName === 'div') {
      if (currentParagraph.getChildrenSize() > 0) {
        flushParagraph();
      }

      element.childNodes.forEach((child) => walkNode(child, formats));
      flushParagraph();
      return;
    }

    element.childNodes.forEach((child) => walkNode(child, nextFormats));
  };

  wrapper.childNodes.forEach((child) => walkNode(child));

  if (currentParagraph.getChildrenSize() > 0 || paragraphs.length === 0) {
    flushParagraph();
  }

  return paragraphs;
}
