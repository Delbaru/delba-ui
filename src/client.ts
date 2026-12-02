/** React state mechanisms without component styles or eager editor imports. */
export { useDraft, type DraftOptions } from './core/Form/useDraft';
export { reconcileDraftValue, sameDraftValue, snapshotDraftValue } from './core/Form/DraftValue';
export { useForm, useFormField } from './core/Form';
export type { DraftStorage, FormOptions, FormController, FormScope, FormErrors } from './core/Form';
export { useActionInvocation, ActionInvocationProvider } from './hooks/useActionInvocation';
export type { ActionInvocationOptions, ActionInvocationController, ActionInvocationResult } from './hooks/useActionInvocation';
export { NavigationGuardScope, useNavigationGuard, useNavigationAttempt, type NavigationAttempt } from './core/Navigation/Guard';
