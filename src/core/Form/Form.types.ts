import type { Binding, Controller as ActionInvocationController, Options as ActionOptions } from '../../hooks/useActionInvocation';
export type { Binding } from '../../hooks/useActionInvocation';
import type { FieldName, FieldEquality, Conflicts } from './Draft';

export type Errors<T extends object> = Partial<Record<FieldName<T>, string>>;

/** Optional consumer-owned persistence transport; it must be scoped and notify all readers. */
export interface Storage {
  read(): { raw: string | null; persisted: boolean; revision?: number };
  /** Optional owner-guarded compare-and-write after a confirmed message outlives its form. */
  acknowledge?(expectedRevision: number, raw: string): boolean;
  write(raw: string): boolean;
  subscribe(listener: () => void): () => void;
}

export type Options<T extends object, R> = {
  /** Stable owner identity supplied by the consumer. Never infer a user or session. */
  scope: string;
  preset: 'default' | 'message';
  /** Choose inline only when the form renders unaddressed errors as well. */
  errorDisplay?: ActionOptions<[]>['errorDisplay'];
  initial: T;
  /** Latest confirmed data, separate from reset/clear defaults. */
  refresh?: T;
  /** Domain-specific equivalence (e.g. normalized decimal input). */
  equal?: FieldEquality<T>;
  /** An empty persist list keeps per-key drafts in memory without storage I/O. */
  draft?: { key: string; persist: readonly FieldName<T>[]; storage?: Storage };
  disabled?: boolean;
  /** Called for actual local field edits, not refresh, restore or acknowledgement. */
  onChange?: (name: FieldName<T>, values: T) => void;
  validate?: (values: T) => Errors<T>;
  /** The captured acknowledgement may settle the exact submission after a confirmed explicit retry. */
  submit: (values: T, settlement: { acknowledge(result: R): void }) => R | Promise<R>;
  /** Consumer-owned abort request; not a server rollback. */
  onCancel?: () => void;
  /** Confirm only fields persisted by this submission; omitted fields keep their draft baseline. */
  saved?: (result: R, submitted: T) => Partial<T>;
  /** Submitted array items removed by identity, even after later additions. */
  consume?: readonly FieldName<T>[];
  onSuccess?: (result: R, submitted: T, current: T) => void;
  /** Optional adaptation of a rejected command into addressed field errors. */
  errorsFrom?: (error: unknown) => Errors<T>;
};

export interface Scope {
  ready: boolean;
  disabled: boolean;
  /** Optional for compatibility with custom scopes; distinguishes an undefined field from an unknown name. */
  hasField?(name: string): boolean;
  readField(name: string): unknown;
  writeField(name: string, value: unknown): void;
  updateField(name: string, change: (previous: unknown) => unknown): void;
  /** Message currently presented by a named field. */
  fieldError(name: string): string | undefined;
  submit: ActionInvocationController<[]>['invoke'];
}

export interface Controller<T extends object> extends Scope {
  values: T;
  changes: Partial<T>;
  /** Refresh conflicts preserve local values and expose the incoming server values. */
  conflicts: Conflicts<T>;
  dirty: boolean;
  valid: boolean;
  /** Complete validation state, including errors on pristine fields. */
  errors: Errors<T>;
  error: unknown;
  loading: boolean;
  persisted: boolean;
  unsaved: boolean;
  /** Known live draft keys of this owner. Discarded entries are excluded until fresh admission/editing. */
  readonly draftKeys: readonly string[];
  /** Addressed revocation/deletion cleanup. Works while disabled; unrelated drafts and Files are preserved. */
  discardDraft(key: string): void;
  set<K extends FieldName<T>>(name: K, value: T[K]): void;
  update<K extends FieldName<T>>(name: K, change: (previous: T[K]) => T[K]): void;
  /** Clear rejection and validation display while preserving the exact draft. */
  clearErrors(): void;
  reset(): void;
  clear(): void;
  receive(initial: T): void;
  cancel?: () => boolean;
  action: Binding;
}
