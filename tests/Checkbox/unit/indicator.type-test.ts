import type { IndicatorOptions, Props as CheckboxProps } from '../../../src/components/Checkbox';

export const indicator: IndicatorOptions = {
    box: {
        w: [16, 16, 16],
        h: [16, 16, 16],
        states: {
            checked: {
                bg: ['blue', 'blue', 'blue'],
            },
        },
    },
    icon: {
        w: [12, 12, 12],
        fill: 'currentColor',
    },
};

export const checkbox: CheckboxProps = {
    name: 'acceptance',
    indicator,
    align_self: ['start', 'center', null],
};

export const checkboxPresets = {
    compact: {
        indicator,
    },
} satisfies import('../../../src/core/Preset').Map<CheckboxProps>;

// @ts-expect-error The native checkbox owns interaction handlers.
export const behaviorInIndicator: IndicatorOptions = { box: { onClick() {} } };
// @ts-expect-error Check and mixed glyphs remain owned by Checkbox.
export const sourceInIndicator: IndicatorOptions = { icon: { src: '/other.svg' } };
