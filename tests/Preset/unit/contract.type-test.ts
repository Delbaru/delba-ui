import type { Style, Map, Props } from '../../../src/core/Preset';
import type { frontend } from '@delba/frontend';

export const presets = {
    secondary: {
        h: [32, 32, 32],
        p: [
            [4, 12],
            [4, 12],
            [4, 12],
        ],
        font_size: [13, 13, 13],
        states: { hover: { bg: ['red', 'red', 'red'] }, disabled: { opacity: 0.4 } },
    },
} as const satisfies Map<frontend.button.Props>;

export const readonlyPreset: Style<frontend.button.Props> = presets.secondary;
export const nativeState: frontend.button.Props = { preset: readonlyPreset, state: ['selected', 'warning'] };
export const generic: Props<frontend.button.Props> = { preset: readonlyPreset };
// @ts-expect-error Events stay on the native component instance.
export const behavior = { onClick: () => undefined } satisfies Style<frontend.button.Props>;
// @ts-expect-error Presets cannot supply native data values.
export const data = { value: 'secret' } satisfies Style<frontend.button.Props>;
// @ts-expect-error Responsive values require exactly three bands.
export const incomplete = { h: [32, 24] } satisfies Style<frontend.button.Props>;

export const layoutAndPaint = {
    align: 'flex_start',
    justify: 'space_between',
    opacity: 0.5,
    states: {
        hover: {
            align: 'center',
            justify: 'end',
            overflow_x: 'hidden',
        },
    },
} satisfies Style<frontend.button.Props>;

// @ts-expect-error Native content remains outside a visual preset.
export const presetContent = { children: 'Unrelated content' } satisfies Style<frontend.button.Props>;
// @ts-expect-error Native events remain outside visual states.
export const stateBehavior = { states: { hover: { onClick: () => undefined } } } satisfies Style<frontend.button.Props>;

export const focusAndWrapping = {
    outline: 'none',
    text_decoration: 'none',
    overflow_wrap: 'break_word',
    text_wrap: ['pretty', 'wrap', null],
    states: {
        focus_visible: {
            outline: 'var(--s-container) solid var(--primary)',
            outline_offset: [4, -2, 'var(--s-container)'],
            text_decoration: 'underline',
            overflow_wrap: 'anywhere',
            text_wrap: 'balance',
        },
    },
} satisfies Style<frontend.button.Props>;

// @ts-expect-error Visual enum values use the canonical snake_case grammar.
export const legacyOverflowWrap = { overflow_wrap: 'break-word' } satisfies Style<frontend.text.Props>;
// @ts-expect-error Outline offsets are lengths rather than CSS side shorthands.
export const outlineSides = { outline_offset: [[2, 4], null, null] } satisfies Style<frontend.flex.Props>;
