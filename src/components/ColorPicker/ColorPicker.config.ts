import type { Props as ButtonProps } from '../Button';
import type { PanelOptions as DropdownPanelOptions } from '../Dropdown';
import type { Props as InputProps } from '../Input';

export const defaultPalette = [
    '#2563EB', '#0891B2', '#059669', '#65A30D', '#CA8A04', '#EA580C',
    '#DC2626', '#DB2777', '#9333EA', '#4F46E5', '#64748B', '#111827',
] as const;

export const defaultLabels = {
    hex: 'HEX color',
    apply: 'Apply',
    clear: 'Default color',
    empty: 'Choose color',
    cancel: 'Cancel',
    invalid: 'Use #RRGGBB',
};

type ButtonAppearance = Pick<ButtonProps,
    'preset' | 'states' | 'className' | 'style' | 'font' | 'w' | 'h' | 'p' | 'r' |
    'bg' | 'color' | 'border_width' | 'border_style' | 'border_color'>;

export interface Props {
    /** Controlled sRGB color in #RRGGBB notation; null selects the caller's default. */
    value: string | null;
    onChange: (value: string | null) => void;
    ariaLabel: string;
    disabled?: boolean;
    /** Show the nullable default/reset action. Defaults to true. */
    allowClear?: boolean;
    /** Fixed suggestions; invalid entries are ignored. Arbitrary HEX remains available. */
    palette?: readonly string[];
    labels?: Partial<typeof defaultLabels>;
    button?: ButtonAppearance;
    swatch?: ButtonAppearance;
    action?: ButtonAppearance;
    input?: Pick<InputProps, 'preset' | 'font' | 'h' | 'p' | 'r' | 'bg' | 'color' | 'border_width' | 'border_style' | 'border_color'>;
    panel?: DropdownPanelOptions;
    className?: string;
}
