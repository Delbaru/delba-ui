import type { frontend } from '@delba/frontend';

export const presets = {
    action: {
        h: 32,
        ratio: [1, null, 1],
        dir: ['row_reverse', 'row', 'row_reverse'],
        align: 'center',
        justify: 'center',
        font: 'body',
        states: { hover: { bg: 'var(--surface)' }, disabled: { opacity: 0.4 } },
    },
} as const satisfies frontend.preset.Map<frontend.button.Props>;

export const button = {
    preset: presets.action,
    dir: 'column',
    type: 'submit',
    name: 'intent',
    value: 'save',
    form: 'editor',
    frontend: {
        motion: { animate: { appearance: { when: 'load', effect: 'fade' } } },
        popup: { preset: 'tooltip', text: 'Save', position: 'right', gap: 8 },
        action: { preset: 'default', run: () => undefined, onSettled: result => result.status },
    },
    onClick: event => event.preventDefault(),
    style: { minWidth: 0, textAlign: 'center' },
} satisfies frontend.button.Props;

export const nativeLink = { href: '/help', new_tab: true, download: true } satisfies frontend.button.Props;
export const input = {
    name: 'title',
    size: 20,
    placeholder_color: 'currentColor',
    preset: { p: [[4, 8], [4, 8], [4, 8]], states: { error: { border_width: 1 } } },
} satisfies frontend.input.Props;
export const textarea = {
    auto_grow: true,
    autoContinue: (value, caret) => ({ value: value + '\n', caret: caret + 1 }),
    layout: 'row',
    gap: 8,
    slots: { actions: 'Send' },
    field: { className: 'native-control', style: { minHeight: 0 } },
} satisfies frontend.textarea.Props;

// @ts-expect-error Product variants belong to consumer presets.
export const buttonVariant = { variant: 'primary' } satisfies frontend.button.Props;
// @ts-expect-error Product sizes belong to consumer presets.
export const buttonSize = { size: 'medium' } satisfies frontend.button.Props;
// @ts-expect-error Native input size is numeric, not a product skin.
export const inputSize = { size: 'fullWidth' } satisfies frontend.input.Props;
// @ts-expect-error Product variants are not a field API.
export const inputVariant = { variant: 'primary' } satisfies frontend.input.Props;
// @ts-expect-error Product size is not a multiline field API.
export const textareaSize = { size: 'default' } satisfies frontend.textarea.Props;
// @ts-expect-error One motion mechanism belongs to frontend.motion.
export const rootMotion = { animate: { idle: { effect: 'glow' } } } satisfies frontend.button.Props;
// @ts-expect-error One collapse mechanism belongs to frontend.collapse.
export const rootCollapse = { collapse: { open: true } } satisfies frontend.flex.Props;
// @ts-expect-error Layout DSL values use snake_case.
export const oldDirection = { dir: 'row-reverse' } satisfies frontend.button.Props;
// @ts-expect-error Native HTML direction is separate from flex direction.
export const invalidDirection = { dir: 'rtl' } satisfies frontend.button.Props;
// @ts-expect-error Native event handlers remain on instances, outside visual presets.
export const invalidPreset = { action: { onClick: () => undefined } } satisfies frontend.preset.Map<frontend.button.Props>;

// @ts-expect-error GridItem has no content/layout change executor.
export const invalidGridItemMotion = { frontend: { motion: { animate: { change: { effect: 'layout' } } } } } satisfies frontend.grid.item.Props;
// @ts-expect-error Generic fields accept only supported appearance/hover/idle effects.
export const invalidInputMotion = { frontend: { motion: { animate: { hover: { effect: 'unknown' } } } } } satisfies frontend.input.Props;
