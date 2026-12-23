import type { CSSProperties, ReactNode } from 'react';

import type { LexicalDocument } from './types';

import { classes as cx } from '#core';

import { isRichRole, roleClassKeys, textVariantClasses } from './roles';
import type { LexicalRoleFields, LexicalLinkNode, LexicalNode } from './LexicalNodes';
import { readNode } from './LexicalParser';
import { renderTextNode, renderVariableNode } from './LexicalInline';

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
