import type { MouseEvent, KeyboardEvent } from 'react';

export type Definition<T> = {
  readonly token: symbol;
  readonly key: (item: T) => string;
};

export interface Item {
  checked: boolean;
  collectionId?: string;
  key?: string;
  toggle(): void;
  selectRange(): void;
  onMouseDown(event: MouseEvent<HTMLElement>): void;
  onClick(event: MouseEvent<HTMLElement>): void;
  onKeyDown(event: KeyboardEvent<HTMLElement>): void;
}

export interface Scope {
  token: symbol;
  domId?: string;
  item(id: string): Item;
}

export interface Options {
  /** A new owner/query key resets local selection and the range anchor. */
  scope?: string;
  retainMissing?: boolean;
  mode?: 'single' | 'multiple';
  /** Require a modifier or explicit command to enter selection. Plain clicks toggle only once active. */
  activation?: 'plain' | 'explicit';
  /** The owner's selection when present. */
  value?: readonly string[];
  /** Initial local selection for each owner. */
  defaultValue?: readonly string[];
  /** Reports changed IDs requested by a collection action. */
  onValueChange?: (ids: readonly string[]) => void;
}

export interface Controller<T> extends Scope {
  items: readonly T[];
  selected: readonly T[];
  ids: readonly string[];
  count: number;
  select(id: string): void;
  unselect(id: string): void;
  toggle(id: string): void;
  selectAll(): void;
  clear(): void;
}
export function defineCollection<T extends { id: string }>(name: string): Definition<T>;
export function defineCollection<T>(name: string, key: (item: T) => string): Definition<T>;
export function defineCollection<T>(name: string, key?: (item: T) => string): Definition<T> {
  return { token: Symbol(name), key: key ?? (item => (item as { id: string }).id) };
}

export function interactive(event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>): boolean {
  const target = event.target as Element | null;
  if (!target?.closest) return false;
  if (!event.currentTarget.contains(target)) return true;
  const nested = target.closest('[data-ui-selectable]');
  if (nested && nested !== event.currentTarget && event.currentTarget.contains(nested)) return true;
  const control = target.closest('a,button,input,textarea,select,label,[role="button"],[role="link"],[role="checkbox"],[role="switch"],[role="radio"],[role="combobox"],[role="menuitem"],[contenteditable]:not([contenteditable="false"])');
  return !!control && control !== event.currentTarget;
}

export function hasTextSelection(event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) {
  return !!event.currentTarget.ownerDocument.defaultView?.getSelection()?.toString();
}

export function normalizeIds(ids: readonly string[], mode: 'single' | 'multiple'): readonly string[] {
  return mode === 'single' ? ids.slice(0, 1) : [...new Set(ids)];
}
