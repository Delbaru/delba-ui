/**
 * Shared HTML / text helpers — used by Text, RichText and any component
 * that deals with HTML-string content.
 */

import type { CSSProperties } from 'react';
import type { Responsive } from './responsive';
import { resolveResponsive } from './responsive';

// ── HTML entity decoding ────────────────────────────────

export const HTML_ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': '\'',
  '&nbsp;': '\u00A0',
};

export const decodeHtmlEntities = (value: string): string =>
  value.replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|amp|lt|gt|quot|nbsp);/g, (entity, decimal, hex) => {
    if (!decimal && !hex) return HTML_ENTITY_MAP[entity] ?? entity;
    const point = decimal ? Number(decimal) : parseInt(hex, 16);
    if (!point || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return '\uFFFD';
    return String.fromCodePoint(point);
  });

export const stripHtmlTags = (value: string): string =>
  value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// Лёгкий синхронный санитайзер для НАШИХ СОБСТВЕННЫХ SVG-иконок (build-ассеты из public/icons и
// инлайн-манифеста — не пользовательский ввод). Это preprocessing доверенных ассетов, а НЕ граница
// безопасности для произвольного SVG. Внешние URL проходят parseRemoteSvg с DOMPurify перед этим шагом.
// Важно для веса: Icon рендерится почти на каждом экране, поэтому DOMPurify тянулся в общий чанк.
// Пользовательский rich-text по-прежнему чистится DOMPurify — см. sanitizeRichTextHtml в ./html-sanitize.
const SVG_SCRIPT_BLOCK = /<script\b[\s\S]*?<\/script\s*>/gi;
const SVG_FOREIGNOBJECT_BLOCK = /<foreignObject\b[\s\S]*?<\/foreignObject\s*>/gi;
const SVG_STRAY_FORBIDDEN_TAG = /<\/?(?:script|foreignObject)\b[^>]*>/gi;
const SVG_EVENT_HANDLER_ATTR = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const SVG_STYLE_ATTR = /\sstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi;
const SVG_JS_HREF = /\s(?:xlink:href|href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi;

export const sanitizeSvgMarkup = (value: string): string =>
  value
    .replace(SVG_SCRIPT_BLOCK, '')
    .replace(SVG_FOREIGNOBJECT_BLOCK, '')
    .replace(SVG_STRAY_FORBIDDEN_TAG, '')
    .replace(SVG_EVENT_HANDLER_ATTR, '')
    .replace(SVG_STYLE_ATTR, '')
    .replace(SVG_JS_HREF, '');

// ── Row-clamp helpers ───────────────────────────────────

export const normalizeRowsValue = (value: number | null | undefined): string | undefined => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return String(Math.max(1, Math.round(value)));
};

type ClampStyle = CSSProperties & {
  '--text-rows-d'?: string;
  '--text-rows-m'?: string;
  '--text-rows-t'?: string;
};

export const buildClampStyle = (rows: Responsive<number> | undefined): ClampStyle => {
  if (rows === undefined) return {};
  const [desktop, mobile, tablet] = resolveResponsive(rows);
  return {
    ...(normalizeRowsValue(desktop) ? { '--text-rows-d': normalizeRowsValue(desktop) } : null),
    ...(normalizeRowsValue(mobile) ? { '--text-rows-m': normalizeRowsValue(mobile) } : null),
    ...(normalizeRowsValue(tablet) ? { '--text-rows-t': normalizeRowsValue(tablet) } : null),
  };
};
