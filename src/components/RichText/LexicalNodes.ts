export type LexicalTextNode = {
  type: 'text';
  text: string;
  format?: number;
  mode?: string;
  style?: string;
  detail?: number;
  version?: number;
};

export type LexicalVariableNode = {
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
export type LexicalRoleFields = {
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

export type LexicalLinkNode = {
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

export type LexicalNode =
  | LexicalTextNode
  | LexicalLineBreakNode
  | LexicalVariableNode
  | LexicalParagraphNode
  | LexicalHeadingNode
  | LexicalListNode
  | LexicalListItemNode
  | LexicalQuoteNode
  | LexicalLinkNode;
