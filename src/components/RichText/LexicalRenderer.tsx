import type { CSSProperties, ReactNode } from 'react';

import type { LexicalDocument } from './types';

import { classes as cx } from '#core';
import { bindShortWords } from '../Text/nonBreaking';

import { isRichRole, roleClassKeys, textVariantClasses } from './roles';

type LexicalTextNode = {
  type: 'text';
  text: string;
  format?: number;
  mode?: string;
  style?: string;
  detail?: number;
  version?: number;
};

type LexicalVariableNode = {
  type: 'variable';
  text: string;
  label?: string;
  variableKey?: string;
  color?: string;
  format?: number;
  mode?: string;
  style?: string;
  detail?: number;
  version?: number;
};

/**
 * Визуальная роль блока, развязанная с его тегом (см. `roles.ts`). Пишет её редактор CMS
 * в свои узлы `rich-paragraph` / `rich-heading`; у обычных узлов Lexical её нет.
 */
type LexicalRoleFields = {
  role?: string;
  roleM?: string;
  roleT?: string;
};

type LexicalParagraphNode = LexicalRoleFields & {
  /**
   * `rich-paragraph` — абзац редактора CMS: тот же абзац, плюс роль. Пока рендер знал только
   * `paragraph`, всё, что человек набирал в админке, на сайте выходило пустым местом:
   * незнакомый узел молча отдаёт `null`.
   */
  type: 'paragraph' | 'rich-paragraph';
  children: LexicalNode[];
  format?: string;
  indent?: number;
  version?: number;
  direction?: string | null;
  textStyle?: string;
  textFormat?: number;
};

type LexicalHeadingNode = LexicalRoleFields & {
  type: 'heading' | 'rich-heading';
  tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  children: LexicalNode[];
  format?: string;
  indent?: number;
  version?: number;
  direction?: string | null;
};

type LexicalListNode = {
  type: 'list' | 'rich-list';
  marker?: string;
  markerColor?: string;
  listType: 'bullet' | 'number';
  children: LexicalNode[];
  start?: number;
  tag?: 'ul' | 'ol';
  version?: number;
};

type LexicalListItemNode = {
  type: 'listitem';
  children: LexicalNode[];
  value?: number;
  version?: number;
};

type LexicalQuoteNode = {
  type: 'quote';
  children: LexicalNode[];
  format?: string;
  indent?: number;
  version?: number;
  direction?: string | null;
};

type LexicalLinkFields = {
  url?: string;
  linkType?: 'custom' | 'internal';
  newTab?: boolean;
  doc?: {
    value?: {
      slug?: string | null;
    } | null;
  } | null;
};

type LexicalLinkNode = {
  type: 'link' | 'autolink';
  children: LexicalNode[];
  fields?: LexicalLinkFields;
  url?: string;
  rel?: string;
  target?: string;
  title?: string;
  version?: number;
};

/** Мягкий перенос строки (Shift+Enter): без него соседние куски текста слипаются. */
type LexicalLineBreakNode = {
  type: 'linebreak';
  version?: number;
};

type LexicalNode =
  | LexicalTextNode
  | LexicalLineBreakNode
  | LexicalVariableNode
  | LexicalParagraphNode
  | LexicalHeadingNode
  | LexicalListNode
  | LexicalListItemNode
  | LexicalQuoteNode
  | LexicalLinkNode;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Неподдерживаемые/повреждённые узлы пропускаются, соседний корректный контент сохраняется. */
function readNode(value: unknown): LexicalNode | null {
  const node = record(value);
  if (!node) return null;
  const type = node.type;
  const string = (key: string): string | undefined => {
    const value = node[key];
    return typeof value === 'string' ? value : undefined;
  };
  if (type === 'text' || type === 'variable') {
    if (typeof node.text !== 'string') return null;
    const text = {
      text: node.text,
      format: typeof node.format === 'number' ? node.format : undefined,
      style: string('style'),
    };
    return type === 'text'
      ? { type, ...text }
      : {
          type,
          ...text,
          label: string('label'),
          variableKey: string('variableKey'),
          color: string('color'),
        };
  }
  if (type === 'linebreak') return { type };
  if (!Array.isArray(node.children)) return null;
  const children = node.children.flatMap((child) => {
    const parsed = readNode(child);
    return parsed ? [parsed] : [];
  });
  const roles = { role: string('role'), roleM: string('roleM'), roleT: string('roleT') };
  if (type === 'paragraph' || type === 'rich-paragraph') return { type, children, ...roles };
  if (type === 'heading' || type === 'rich-heading') {
    const tag = node.tag;
    if (
      tag !== 'h1' &&
      tag !== 'h2' &&
      tag !== 'h3' &&
      tag !== 'h4' &&
      tag !== 'h5' &&
      tag !== 'h6'
    )
      return null;
    return { type, tag, children, ...roles };
  }
  if (type === 'list' || type === 'rich-list')
    return {
      type,
      children,
      marker: string('marker'),
      markerColor: string('markerColor'),
      start: typeof node.start === 'number' ? node.start : undefined,
      listType: node.listType === 'number' ? 'number' : 'bullet',
      tag: node.tag === 'ol' ? 'ol' : 'ul',
    };
  if (type === 'listitem' || type === 'quote') return { type, children };
  if (type === 'link' || type === 'autolink') {
    const fields = record(node.fields),
      doc = record(fields?.doc),
      entry = record(doc?.value);
    return {
      type,
      children,
      url: string('url'),
      target: string('target'),
      rel: string('rel'),
      title: string('title'),
      fields: fields
        ? {
            url: typeof fields.url === 'string' ? fields.url : undefined,
            linkType: fields.linkType === 'internal' ? 'internal' : 'custom',
            newTab: fields.newTab === true,
            doc: entry
              ? { value: { slug: typeof entry.slug === 'string' ? entry.slug : undefined } }
              : undefined,
          }
        : undefined,
    };
  }
  return null;
}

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

function renderTextNode(node: LexicalTextNode, key: string): ReactNode {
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

function renderVariableNode(node: LexicalVariableNode, key: string, styles: Record<string, string>): ReactNode {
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

function resolveLinkHref(node: LexicalLinkNode): string | undefined {
  if (node.fields?.linkType === 'internal') {
    const slug = node.fields.doc?.value?.slug;

    if (slug) {
      return `/${slug}`;
    }
  }

  return node.fields?.url || node.url;
}

/**
 * Классы роли блока — только те, что заданы в данных; блок без роли красит вариант текста.
 *
 * Блок, чьи роли все из прежнего словаря (`RICH_ROLES`), — классами модуля, как раньше. Хоть
 * одна роль вне словаря — вариант типографики проекта, и тогда ВЕСЬ блок идёт утилитами
 * (`textVariantClasses`): `.role-h3` модуля и `m_text_p1` утилит одной специфичности, и какая
 * победит на мобилке, решал бы порядок двух разных файлов стилей.
 */
function roleClass(node: LexicalRoleFields, styles: Record<string, string>): string | undefined {
  const roles = [node.role, node.roleM, node.roleT].filter(
    (role) => role !== undefined && role !== null && role !== '',
  );
  const legacy = roles.every((role) => isRichRole(role));
  const classes = legacy
    ? roleClassKeys(node.role, node.roleM, node.roleT).map((key) => styles[key])
    : textVariantClasses(node.role, node.roleM, node.roleT);
  return classes.length > 0 ? cx(...classes) : undefined;
}

function renderNode(node: LexicalNode, index: number, links: 'active' | 'text', styles: Record<string, string>): ReactNode {
  const key = `node-${index}`;

  if (node.type === 'variable') {
    return renderVariableNode(node, key, styles);
  }

  if (node.type === 'text') {
    return renderTextNode(node, key);
  }

  if (node.type === 'linebreak') {
    return <br key={key} />;
  }

  if (node.type === 'paragraph' || node.type === 'rich-paragraph') {
    return (
      <p
          key={key}
          className={roleClass(node, styles)}
      >
        {node.children?.map((child, i) => renderNode(child, i, links, styles))}
      </p>
    );
  }

  if (node.type === 'heading' || node.type === 'rich-heading') {
    const Tag = node.tag || 'h2';
    return (
      <Tag
          key={key}
          className={roleClass(node, styles)}
      >
        {node.children?.map((child, i) => renderNode(child, i, links, styles))}
      </Tag>
    );
  }

  if (node.type === 'list' || node.type === 'rich-list') {
    const Tag = node.listType === 'number' || node.tag === 'ol' ? 'ol' : 'ul';
    return (
      <Tag
          key={key}
          start={Tag === 'ol' ? node.start : undefined}
          style={
          {
            listStyleType: Tag === 'ol' ? 'decimal' : node.marker === 'dash' ? '"—  "' : 'disc',
            '--rich-list-marker-color': node.markerColor || 'currentColor',
          } as CSSProperties
        }
      >
        {node.children?.map((child, i) => renderNode(child, i, links, styles))}
      </Tag>
    );
  }

  if (node.type === 'listitem') {
    return <li key={key}>{node.children?.map((child, i) => renderNode(child, i, links, styles))}</li>;
  }

  if (node.type === 'quote') {
    return (
      <blockquote key={key}>
        {node.children?.map((child, i) => renderNode(child, i, links, styles))}
      </blockquote>
    );
  }

  if (node.type === 'link' || node.type === 'autolink') {
    if (links === 'text') {
      return <span key={key}>{node.children?.map((child, i) => renderNode(child, i, links, styles))}</span>;
    }
    const href = resolveLinkHref(node);

    if (!href) {
      return node.children?.map((child, i) => renderNode(child, i, links, styles));
    }

    const target = node.fields?.newTab ? '_blank' : node.target;
    const rel = target === '_blank' ? 'noopener noreferrer' : node.rel;

    return (
      <a
          key={key}
          href={href}
          target={target}
          rel={rel}
          title={node.title}
      >
        {node.children?.map((child, i) => renderNode(child, i, links, styles))}
      </a>
    );
  }

  return null;
}

export function renderLexicalContent(
  content: LexicalDocument | null | undefined,
  links: 'active' | 'text' = 'active',
  styles: Record<string, string> = {},
): ReactNode {
  if (!Array.isArray(content?.root?.children)) return null;

  return (
    <>
      {content.root.children.map((value, index) => {
        const node = readNode(value);
        return node ? renderNode(node, index, links, styles) : null;
      })}
    </>
  );
}
