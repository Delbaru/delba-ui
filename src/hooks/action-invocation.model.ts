import type { Result, FailureHandler, CancellationPredicate } from './ActionInvocationProvider';

export type Command<A extends readonly unknown[]> = (...args: A) => unknown;
export interface Options<A extends readonly unknown[]> {
  action?: Command<A>;
  /** Independent row commands may overlap; shared admissionKey remains exclusive. */
  concurrency?: 'single' | 'parallel';
  onSettled?: (result: Result) => void;
  actionName?: string;
  /** A mounted inline owner renders the failure itself. The result remains failed. */
  errorDisplay?: 'provider' | 'inline';
  onSuccess?: () => void;
  /** Requests cancellation; the admission remains held until settlement. */
  onCancel?: () => void;
  /** Optional local identity (form/record) in addition to the provider scope. */
  identity?: string;
  /** Explicitly shared operation identity; remains held through unmount until settlement. */
  admissionKey?: string;
}
export interface Controller<A extends readonly unknown[]> {
  pending: boolean;
  cancel?: () => boolean;
  /** Returns undefined for no action/reentry, otherwise a handled settlement. */
  invoke: (...args: A) => Promise<Result> | undefined;
}

export type Binding =
  | (Omit<Options<[]>, 'action'> & {
      preset: 'default';
      run: () => unknown;
      controller?: never;
      disabled?: boolean;
    })
  | { preset: 'default'; controller: Controller<[]>; run?: never; disabled?: boolean };

export function isThenable(value: unknown): value is PromiseLike<unknown> {
  return value !== null && (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function';
}

/** No CRM dependency: web/native aborts are recognised by their public name. */
export function isAbortActionError(error: unknown): boolean {
  return error !== null && typeof error === 'object' &&
    'name' in error && (error as { name: unknown }).name === 'AbortError';
}

export function reportFailure(error: unknown, actionName: string | undefined, handler?: FailureHandler | null) {
  if (!handler) {
    console.error('Unhandled UI action failure', error);
    return;
  }
  try { handler(error, { actionName }); }
  catch (reportError) { console.error('UI action error reporter failed', reportError); }
}

export function classifyFailure(error: unknown, predicate?: CancellationPredicate | null): Result {
  let cancelled = isAbortActionError(error);
  if (predicate) {
    try { cancelled = predicate(error) || cancelled; }
    catch (predicateError) { console.error('UI action cancellation predicate failed', predicateError); }
  }
  return cancelled ? { status: 'cancelled', reason: error } : { status: 'failed', error };
}
