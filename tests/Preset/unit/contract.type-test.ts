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
