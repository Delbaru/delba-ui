import type { CheckboxIndicatorOptions, CheckboxPresets, CheckboxProps } from '../../../src/components/Checkbox';

export const indicator: CheckboxIndicatorOptions = {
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
    alignSelf: ['start', 'center', null],
};

export const checkboxPresets = {
    compact: {
        indicator,
    },
} satisfies CheckboxPresets;

// @ts-expect-error The native checkbox owns interaction handlers.
export const behaviorInIndicator: CheckboxIndicatorOptions = { box: { onClick() {} } };
// @ts-expect-error Check and mixed glyphs remain owned by Checkbox.
export const sourceInIndicator: CheckboxIndicatorOptions = { icon: { src: '/other.svg' } };
