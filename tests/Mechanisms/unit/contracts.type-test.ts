import { frontend } from '../../../src';

type Item = { id: string; label: string };
declare const definition: frontend.collection.Definition<Item>;
declare const items: readonly Item[];

/** The two-argument collection contract remains usable for stable owner scopes. */
export const useStableCollection = () => frontend.collection.use(definition, items);
export const collectionOptions: frontend.collection.Options = { mode: 'multiple', retainMissing: true };
export const popupOptions: frontend.popup.Options = {
  preset: 'context',
  label: 'Item actions',
  children: null,
};
export const collapseOptions: frontend.collapse.Options = {
  defaultOpen: false,
  gap: [4, 8, 12],
};
export const scrollOptions: frontend.scroll.Options = {
  preset: 'feed',
  height: { min: [120, 160, 200], max: [240, 280, 320] },
  width: { min: [240, 320, 400], max: [640, 720, 800] },
  p: { top: [4, 8, 12], right: 8 },
};
export const asyncOptions: frontend.async.Options<Item> = {
  preset: 'default',
  resource: { data: { id: 'one', label: 'One' } },
  timing: { delay: 100, hide: 150 },
};
export const groupedAsyncOptions: frontend.async.Options<{ item: Item }> = {
  preset: 'default', resources: { item: { data: { id: 'one', label: 'One' } } },
};
// @ts-expect-error Required named resources determine the corresponding data type.
export const invalidGroupedAsyncOptions: frontend.async.Options<{ count: number }> = { preset: 'default', resources: { count: { data: 'one' } } };
// @ts-expect-error A required resource group is a named record, never primitive data.
export const invalidPrimitiveAsyncOptions: frontend.async.Options<number> = { preset: 'default', resources: 3 };
export const actionOptions: frontend.action.Binding = {
  preset: 'default',
  run: async () => undefined,
};
export const formOptions: frontend.form.Options<{ text: string }, void> = {
  scope: 'mechanism-type-contract',
  preset: 'default',
  initial: { text: '' },
  submit: () => undefined,
};
export type MechanismHookContracts = [
  typeof frontend.collection.use,
  typeof frontend.popup,
  typeof frontend.collapse.use,
  typeof frontend.scroll.feed.use,
  typeof frontend.async.use,
  typeof frontend.action.use,
  typeof frontend.form.use,
];

export type ScrollbarContract = NonNullable<Extract<frontend.scroll.Options, { preset: 'default' | 'feed' }>['scrollbar']>;

export const fieldConflicts: frontend.form.draft.Conflicts<{ title: string; count: number }> = {
  title: { previous: 'old', incoming: 'new' },
  count: { previous: 1, incoming: 2 },
};
// @ts-expect-error A numeric field cannot receive a string conflict value.
export const invalidConflict: frontend.form.draft.Conflicts<{ count: number }> = { count: { previous: 1, incoming: '2' } };

/** DOM-free input from an independent collection; no refs or manual target wiring. */
export const useResourceFeed = () => frontend.scroll.feed.resource.use({ scope: 'activity', enabled: true });
