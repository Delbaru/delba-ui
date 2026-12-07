import type { Responsive } from '../base/responsive';

export const ALIGN_ITEMS = {
    stretch: 'stretch',
    center: 'center',
    flex_start: 'flex-start',
    flex_end: 'flex-end',
    start: 'start',
    end: 'end',
    baseline: 'baseline'
} as const;
export const JUSTIFY_CONTENT = {
    flex_start: 'flex-start',
    flex_end: 'flex-end',
    start: 'start',
    end: 'end',
    center: 'center',
    space_between: 'space-between',
    space_around: 'space-around',
    space_evenly: 'space-evenly'
} as const;

export const ALIGN_SELF = { auto: 'auto', ...ALIGN_ITEMS } as const;

export const DISPLAY = {
    flex: 'flex',
    block: 'block',
    contents: 'contents',
    inline_flex: 'inline-flex',
    inline_block: 'inline-block',
} as const;

export const DIRECTION = {
    row: 'row',
    row_reverse: 'row-reverse',
    column: 'column',
    column_reverse: 'column-reverse',
} as const;

export const WRAP = {
    nowrap: 'nowrap',
    wrap: 'wrap',
    wrap_reverse: 'wrap-reverse',
} as const;

export const JUSTIFY_ITEMS = {
    start: 'start',
    end: 'end',
    center: 'center',
    stretch: 'stretch',
} as const;

export const ALIGN_CONTENT = {
    start: 'start',
    end: 'end',
    center: 'center',
    stretch: 'stretch',
    space_between: 'space-between',
    space_around: 'space-around',
    space_evenly: 'space-evenly',
} as const;

export const AUTO_FLOW = {
    row: 'row',
    column: 'column',
    dense: 'dense',
    row_dense: 'row dense',
    column_dense: 'column dense',
} as const;

export interface GapProps {
    gap?: Responsive<number>;
    row_gap?: Responsive<number>;
    column_gap?: Responsive<number>;
}

export namespace flow {
    export interface Props extends GapProps {
        dir?: Responsive<keyof typeof DIRECTION>;
        align?: Responsive<keyof typeof ALIGN_ITEMS>;
        justify?: Responsive<keyof typeof JUSTIFY_CONTENT>;
        wrap?: Responsive<keyof typeof WRAP>;
        /** Native flow for neutral surfaces; flex remains the default. */
        display?: Responsive<keyof typeof DISPLAY>;
    }
}
