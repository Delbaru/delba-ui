export const STATE_ATTRIBUTE = 'state';

export type ComponentStateName = string;
export type ComponentStateValue = ComponentStateName | readonly ComponentStateName[] | null | undefined;

// ---------------------------------------------------------------------------
// Internal tokenizer
// ---------------------------------------------------------------------------

export function tokenizeComponentState(value: ComponentStateValue): string[] {
  if (!value) return [];

  const rawValues = Array.isArray(value) ? value : [value];
  const states: string[] = [];

  for (const item of rawValues) {
    if (!item) continue;

    for (const token of item.split(/\s+/)) {
      const normalizedToken = token.trim();

      if (!normalizedToken || states.includes(normalizedToken)) continue;
      states.push(normalizedToken);
    }
  }

  return states;
}

// ---------------------------------------------------------------------------
// Low-level helpers (kept exported for direct use where needed)
// ---------------------------------------------------------------------------

export function normalizeComponentState(value: ComponentStateValue): string | undefined {
  const states = tokenizeComponentState(value);
  return states.length > 0 ? states.join(' ') : undefined;
}

/**
 * Собирает state-атрибут из нескольких значений.
 * Falsy значения (false, null, undefined, '') автоматически отфильтровываются.
 *
 * Использование:
 *   {...stateProps(state, disabled && 'disabled', displayError && 'error')}
 */
export function stateProps(...values: (ComponentStateValue | false)[]): { state: string } | Record<string, never> {
  const filtered = values.filter(Boolean) as ComponentStateValue[];
  const s = mergeComponentStates(...filtered);
  return s ? { state: s } : {};
}

export function mergeComponentStates(...values: ComponentStateValue[]): string | undefined {
  const states: string[] = [];

  for (const value of values) {
    for (const token of tokenizeComponentState(value)) {
      if (!states.includes(token)) {
        states.push(token);
      }
    }
  }

  return states.length > 0 ? states.join(' ') : undefined;
}

export function removeComponentStates(currentValue: string | null, valueToRemove: ComponentStateValue): string | undefined {
  const removableStates = tokenizeComponentState(valueToRemove);
  const nextStates = tokenizeComponentState(currentValue).filter((token) => !removableStates.includes(token));
  return nextStates.length > 0 ? nextStates.join(' ') : undefined;
}
