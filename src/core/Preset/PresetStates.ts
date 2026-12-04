/** Native state order and exact CSS predicates share one owning dictionary. */
export const PRESET_STATE_SELECTORS = {
    "hover": ":is(:hover, [state~=\"hover\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focus": ":is(:focus-within, [state~=\"focus\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focus_within": ":is(:focus-within, [state~=\"focus_within\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "focus_visible": ":is(:focus-visible, [state~=\"focus_visible\"], :has(:focus-visible)):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))):not(:is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"])))",
    "active": ":is([state~=\"active\"], [aria-current]:not([aria-current=\"false\"]), :has(> [data-ui-preset-field][state~=\"active\"])):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"])))",
    "pressed": ":is(:active, [state~=\"pressed\"], [aria-pressed=\"true\"]):not(:is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"])))",
    "checked": ":is(:checked, [state~=\"checked\"], [aria-checked=\"true\"], label:has(input:checked))",
    "open": ":is([open], [state~=\"open\"], [aria-expanded=\"true\"])",
    "selected": ":is([state~=\"selected\"], [aria-selected=\"true\"], :where([state~=\"selected\"], [aria-selected=\"true\"]) *)",
    "error": ":is([state~=\"error\"], [aria-invalid]:not([aria-invalid=\"false\"]), :has(> [data-ui-preset-field][state~=\"error\"]))",
    "disabled": ":is(:disabled, [disabled], [aria-disabled=\"true\"], [state~=\"disabled\"], label:has(input:disabled), :has(> [data-ui-preset-field][state~=\"disabled\"]))"
} as const;

export type NativeState = keyof typeof PRESET_STATE_SELECTORS;
