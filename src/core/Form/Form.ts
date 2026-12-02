'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isAbortActionError } from '../../hooks/action-invocation.model';
import { useActionInvocation } from '../../hooks/useActionInvocation';
import {
  acknowledgeDraft, createDraft, receiveDraft, resetDraft, sameValue, setField, snapshotValue,
  type DraftSnapshot, type FieldName,
} from './Draft';
import { decodeDraft, draftStorageKey, encodeDraft } from './Storage';
import { createBrowserDraftStorage } from './BrowserStorage';
import type { DraftStorage, FormController, FormErrors, FormOptions } from './Form.types';
import { useSurfaceActive } from '../Surface';

type Entry<T extends object> = {
  initial: T;
  draft: DraftSnapshot<T>;
  discarded: boolean;
  /** Discarded durable data stays blocked until this entry makes a fresh successful write. */
  storageSuppressed: boolean;
  ready: boolean;
  persisted: boolean;
  error: unknown;
  editedFields: Set<FieldName<T>>;
  revealErrors: boolean;
  submission?: symbol;
  storageKey?: string;
  persist: readonly FieldName<T>[];
  lastReceived?: T;
  storageRevision?: number;
  persistedText?: string;
  browserStorage?: DraftStorage;
  storageBinding?: { storage: DraftStorage | undefined };
};
function hasErrors(errors: object): boolean {
  return Object.values(errors).some(Boolean);
}

/** A hook owns its form and in-memory drafts; no module-wide user state. */
export function useForm<T extends object, R>(options: FormOptions<T, R>): FormController<T> {
  const surfaceActive = useSurfaceActive();
  const { scope, draft, initial } = options;
  const key = draft?.key ?? '';
  type Owner = { scope: string; token: symbol; entries: Map<string, Entry<T>> };
  const createOwner = (): Owner => ({ scope, token: Symbol(), entries: new Map() });
  const [storedOwner, setOwner] = useState<Owner>(createOwner);
  const owner = storedOwner.scope === scope ? storedOwner : createOwner();
  const [, render] = useState(0);
  const notify = () => render(value => value + 1);
  const admissionKey = draft && scope ? draftStorageKey(scope, key) : undefined;
  const persist = (draft?.persist ?? []).filter(name => typeof initial[name] === 'string');
  const storageKey = persist.length ? admissionKey : undefined;
  const existing = owner.entries.get(key);
  const entry: Entry<T> = existing ?? {
    initial: snapshotValue(initial), discarded: false, storageSuppressed: false,
    draft: createDraft(initial), ready: !draft || !persist.length, persisted: !draft, error: undefined, storageKey, persist,
    editedFields: new Set(), revealErrors: false,
    browserStorage: storageKey ? createBrowserDraftStorage(storageKey) : undefined,
  };
  const storage = storageKey ? draft?.storage ?? entry.browserStorage : undefined;
  const browserStorage = storage === entry.browserStorage;
  // A render may be interrupted. Do not mutate the previously committed owner map.
  const entries = existing ? owner.entries : new Map(owner.entries).set(key, entry);
  if (owner !== storedOwner || entries !== owner.entries) setOwner({ ...owner, entries });
  const disabled = !!options.disabled || !scope || !surfaceActive;
  const current = useRef({ owner: owner.token, entries, entry, disabled, storage, selection: Symbol() });
  useLayoutEffect(() => {
    // Adapter identity is committed, never taken from an interrupted render.
    if (!entry.storageBinding || entry.storageBinding.storage !== storage) {
      entry.storageBinding = { storage };
    }
    const previous = current.current;
    const sameSelection = previous.owner === owner.token && previous.entry === entry && previous.storage === storage;
    current.current = { owner: owner.token, entries, entry, disabled, storage, selection: sameSelection ? previous.selection : Symbol() };
  }, [owner.token, entries, entry, disabled, storage]);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    if (!entry.discarded || disabled) return;
    // Re-authorized resources start from clean memory, never the discarded durable payload.
    entry.discarded = false;
    notify();
  }, [entry, disabled]);

  const save = () => {
    if (!storageKey || !storage) return;
    try {
      const raw = encodeDraft(entry.draft.values, persist);
      if (browserStorage && !entry.storageSuppressed && entry.persisted && raw === entry.persistedText) return;
      entry.persisted = storage.write(raw);
      if (entry.persisted) entry.storageSuppressed = false;
      if (entry.persisted && browserStorage) entry.persistedText = raw;
      if (entry.persisted || !browserStorage) entry.storageRevision = storage.read().revision;
    } catch {
      entry.persisted = false;
    }
  };

  const readStored = (restore: boolean) => {
    if (!isOwner() || entry.discarded || entry.storageSuppressed) return;
    if (!storageKey || !storage || (browserStorage && !restore && !entry.persisted)) return;
    try {
      const stored = storage.read();
      if (browserStorage && !stored.persisted) { entry.persisted = false; return; }
      const remote = decodeDraft(stored.raw, initial, persist);
      if (browserStorage && stored.persisted) entry.persistedText = encodeDraft({ ...initial, ...remote }, persist);
      const revision = stored.revision;
      const changedExternally = entry.storageRevision !== undefined && revision !== undefined && revision !== entry.storageRevision;
      for (const name of persist) {
        // Shared message drafts intentionally reflect the same owner's other surface.
        // Edit forms preserve local dirty fields on external refresh.
        if (!restore && options.preset !== 'message' &&
          !sameValue(entry.draft.values[name], entry.draft.baseline[name])) continue;
        const value = Object.hasOwn(remote, name) ? remote[name] : initial[name];
        entry.draft = setField(entry.draft, name, value as T[typeof name], changedExternally);
      }
      entry.persisted = stored.persisted;
      entry.storageRevision = revision;
    } catch {
      entry.persisted = false;
    }
  };

  // Storage listeners follow the latest committed options, not the render in
  // which the subscription was first established.
  const subscription = useRef<{
    entry: Entry<T>; storageKey: string | undefined; storage: DraftStorage | undefined;
    disabled: boolean;
    read: (restore: boolean) => void;
  } | null>(null);
  useLayoutEffect(() => {
    subscription.current = { entry, storageKey, storage, disabled, read: readStored };
    return () => { subscription.current = null; };
  });

  useEffect(() => {
    if (!storageKey) return;
    let active = true;
    const binding = entry.storageBinding;
    const read = (restore: boolean) => {
      const latest = subscription.current;
      if (!active || !latest || latest.entry !== entry ||
          latest.disabled || entry.discarded || entry.storageBinding !== binding ||
          latest.storageKey !== storageKey || latest.storage !== storage) return false;
      latest.read(restore);
      return true;
    };
    if (!entry.discarded && !disabled) {
      if (!read(!entry.ready)) return;
      entry.ready = true;
      notify();
    }
    const receive = () => {
      if (read(false)) notify();
    };
    if (!storage) return;
    let unsubscribe: () => void;
    try {
      unsubscribe = storage.subscribe(receive);
    } catch {
      entry.persisted = false;
      notify();
      return;
    }
    return () => {
      active = false;
      try { unsubscribe(); }
      catch { /* A broken persistence adapter must not prevent form cleanup. */ }
    };
  }, [entry, storageKey, storage, disabled, entry.storageBinding]);

  useEffect(() => {
    if (!isOwner() || entry.discarded) return;
    const incoming = options.refresh;
    if (!incoming || sameValue(entry.lastReceived, incoming)) return;
    entry.lastReceived = snapshotValue(incoming);
    entry.draft = receiveDraft(entry.draft, incoming, options.equal);
    entry.error = undefined;
    notify();
  }, [entry, options.refresh, options.equal]);

  const equal = options.equal ?? ((_field: FieldName<T>, left: T[FieldName<T>], right: T[FieldName<T>]) => sameValue(left, right));
  const isOwner = () => mounted.current && current.current.owner === owner.token;
  const isCurrent = () => isOwner() && current.current.entry === entry;
  const canEdit = () => isCurrent() && entry.ready && !current.current.disabled && current.current.storage === storage;
  const update = <K extends FieldName<T>>(name: K, change: (previous: T[K]) => T[K]) => {
    if (!canEdit()) return;
    if (storage) readStored(false);
    const before = entry.draft;
    entry.draft = setField(before, name, change(before.values[name]));
    if (entry.draft !== before) {
      entry.discarded = false;
      entry.editedFields.add(name);
    }
    entry.error = undefined;
    save();
    if (entry.draft !== before) options.onChange?.(name, snapshotValue(entry.draft.values));
    notify();
  };
  const set = <K extends FieldName<T>>(name: K, value: T[K]) => update(name, () => value);
  const clientErrors: FormErrors<T> = options.validate?.(entry.draft.values) ?? {};
  const serverErrors = entry.error === undefined ? undefined : options.errorsFrom?.(entry.error);
  const errors: FormErrors<T> = { ...clientErrors };
  if (serverErrors) {
    for (const name of Object.keys(serverErrors) as FieldName<T>[]) {
      if (serverErrors[name]) errors[name] = serverErrors[name];
    }
  }
  const valid = !hasErrors(errors);
  const invocation = useActionInvocation({
    // Switching rooms does not release the active ticket. The old request may still commit.
    identity: scope,
    admissionKey,
    onCancel: options.onCancel,
    action: async () => {
      if (!canEdit()) return;
      if (storageKey) readStored(false);
      const serverValidation = entry.error === undefined ? {} : options.errorsFrom?.(entry.error) ?? {};
      if (hasErrors(serverValidation) || hasErrors(options.validate?.(entry.draft.values) ?? {})) return;
      const submitted = snapshotValue(entry.draft);
      const submittedRevision = entry.storageRevision;
      const submittedBinding = entry.storageBinding;
      const submittedSelection = current.current.selection;
      const submission = Symbol();
      entry.submission = submission;
      entry.error = undefined;
      let acknowledged = false;
      const acknowledge = (result: R) => {
        if (acknowledged) return;
        acknowledged = true;
        // A replacement adapter (including A → B → A) must not receive an old settlement.
        if (entry.storageBinding !== submittedBinding) return;
        // An explicit later message submit owns its own fields, including reused files.
        if (options.preset === 'message' && entry.submission !== submission) return;
        if (!isOwner()) {
          // Only an explicit, session-guarded adapter may acknowledge after unmount.
          // Never restore a closed form or erase a later revision of shared text.
          if (!mounted.current && options.preset === 'message' && submittedRevision !== undefined) {
            try { storage?.acknowledge?.(submittedRevision, encodeDraft(initial, persist)); }
            catch (error) { console.error('Draft acknowledgement failed', error); }
          }
          return;
        }
        const saved = options.saved?.(result, submitted.values) ??
          (options.preset === 'message' ? initial : submitted.values);
        // A second surface may have changed persisted text while the request was in flight.
        if (storage) readStored(false);
        for (const name of entry.editedFields) {
          if (entry.draft.revisions[name] === submitted.revisions[name]) entry.editedFields.delete(name);
        }
        entry.revealErrors = false;
        entry.draft = acknowledgeDraft(entry.draft, submitted, saved, options.consume);
        if (entry.submission === submission) entry.error = undefined;
        save();
        notify();
        if (entry.submission === submission && isCurrent() && current.current.selection === submittedSelection) {
          try { options.onSuccess?.(result, submitted.values, entry.draft.values); }
          catch (error) { console.error('Form acknowledgement callback failed', error); }
        }
      };
      try {
        const result = await options.submit(submitted.values, { acknowledge });
        acknowledge(result);
      } catch (error) {
        // A verified receipt may already have acknowledged this form before a transport abort.
        if (acknowledged) return;
        if (!isOwner() || entry.storageBinding !== submittedBinding || entry.submission !== submission) throw new DOMException('Form scope changed', 'AbortError');
        if (!isAbortActionError(error)) entry.error = error;
        if (!isCurrent() || current.current.selection !== submittedSelection) throw new DOMException('Form scope changed', 'AbortError');
        throw error;
      } finally {
        if (isOwner()) notify();
      }
    },
  });

  const values = entry.draft.values;
  const changes: Partial<T> = {};
  for (const name of Object.keys(values) as FieldName<T>[]) {
    if (!sameValue(values[name], entry.draft.baseline[name])) changes[name] = values[name];
  }
  const dirty = (Object.keys(values) as FieldName<T>[]).some(name => !equal(name, values[name], entry.draft.baseline[name]));
  const replace = (next: (current: DraftSnapshot<T>) => DraftSnapshot<T>, resetValidation = false) => {
    if (!canEdit()) return;
    if (storage) readStored(false);
    entry.draft = next(entry.draft);
    entry.discarded = false;
    entry.error = undefined;
    if (resetValidation) {
      entry.editedFields.clear();
      entry.revealErrors = false;
    }
    save();
    notify();
  };

  const submit = () => {
    if (!canEdit()) return undefined;
    if (storageKey) readStored(false);
    const serverValidation = entry.error === undefined ? {} : options.errorsFrom?.(entry.error) ?? {};
    if (hasErrors(serverValidation) || hasErrors(options.validate?.(entry.draft.values) ?? {})) {
      entry.revealErrors = true;
      notify();
      return undefined;
    }
    return invocation.invoke();
  };
  const unsaved = [...entries.values()].some(target =>
    !target.discarded &&
    (Object.keys(target.draft.values) as FieldName<T>[]).some(name => {
      const value = target.draft.values[name];
      if (equal(name, value, target.draft.baseline[name])) return false;
      return !target.storageKey || !target.persisted || !target.persist.includes(name) || typeof value !== 'string';
    }),
  );

  const discardDraft = (draftKey: string) => {
    if (!isOwner()) return;
    const target = current.current.entries.get(draftKey);
    if (!target || target.discarded) return;
    const targetStorage = target.storageBinding?.storage;
    // Keep only a clean tombstone in the existing entries map. The entry's old
    // closures lose their binding identity before any storage adapter can notify.
    target.discarded = true;
    target.storageSuppressed = true;
    target.storageBinding = { storage: targetStorage };
    target.submission = undefined;
    target.error = undefined;
    target.editedFields.clear();
    target.revealErrors = false;
    target.draft = createDraft(target.initial);
    target.lastReceived = undefined;
    target.storageRevision = undefined;
    target.persistedText = undefined;
    target.ready = true;
    target.persisted = !target.storageKey;
    if (target.storageKey && targetStorage) {
      try {
        const raw = encodeDraft(target.initial, target.persist);
        target.persisted = targetStorage.write(raw);
        if (target.persisted) {
          if (targetStorage === target.browserStorage) target.persistedText = raw;
          target.storageRevision = targetStorage.read().revision;
        }
      } catch {
        target.persisted = false;
        target.storageSuppressed = true;
      }
    }
    notify();
  };

  return {
    values, changes, conflicts: entry.draft.conflicts ?? {}, dirty, valid, errors, disabled, ready: entry.ready,
    error: entry.error, persisted: entry.persisted,
    unsaved,
    draftKeys: Object.freeze([...entries].filter(([, target]) => !target.discarded).map(([draftKey]) => draftKey)),
    discardDraft,
    loading: invocation.pending,
    set,
    update,
    hasField: name => Object.hasOwn(values, name),
    readField: name => Object.hasOwn(values, name) ? values[name as FieldName<T>] : undefined,
    writeField: (name, value) => {
      if (Object.hasOwn(values, name)) set(name as FieldName<T>, value as T[FieldName<T>]);
    },
    updateField: (name, change) => {
      if (!Object.hasOwn(entry.draft.values, name)) return;
      const field = name as FieldName<T>;
      update(field, previous => change(previous) as T[typeof field]);
    },
    fieldError: name => {
      const field = name as FieldName<T>;
      return entry.revealErrors || entry.editedFields.has(field) ? errors[field] : serverErrors?.[field];
    },
    clearErrors: () => {
      if (!isCurrent()) return;
      entry.error = undefined;
      entry.editedFields.clear();
      entry.revealErrors = false;
      notify();
    },
    reset: () => replace(current => resetDraft(current, current.baseline), true),
    clear: () => replace(current => resetDraft(current, initial), true),
    receive: next => replace(current => receiveDraft(current, next, options.equal)),
    submit,
    cancel: invocation.cancel,
    action: { preset: 'default', controller: { pending: invocation.pending, invoke: submit, cancel: invocation.cancel }, disabled: disabled || !entry.ready || !valid },
  };
}
