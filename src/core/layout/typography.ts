/** Canonical visual fields mapped to native CSS; config, registry and compiler share these. */
export const TYPOGRAPHY_PROPERTIES = {
    font_family: 'font-family',
    font_size: 'font-size',
    font_weight: 'font-weight',
    line_height: 'line-height',
    letter_spacing: 'letter-spacing',
    text_transform: 'text-transform',
} as const;

export const TEXT_TRANSFORM = {
    none: 'none',
    uppercase: 'uppercase',
    lowercase: 'lowercase',
    capitalize: 'capitalize',
    full_width: 'full-width',
} as const;
export const TEXT_ALIGN = {
    left: 'left',
    right: 'right',
    center: 'center',
    justify: 'justify',
    start: 'start',
    end: 'end',
} as const;
export const WHITE_SPACE = {
    normal: 'normal',
    nowrap: 'nowrap',
    pre: 'pre',
    pre_wrap: 'pre-wrap',
    pre_line: 'pre-line',
    break_spaces: 'break-spaces',
} as const;

export const OVERFLOW_WRAP = {
    normal: 'normal',
    break_word: 'break-word',
    anywhere: 'anywhere',
} as const;

export const TEXT_WRAP = {
    wrap: 'wrap',
    nowrap: 'nowrap',
    balance: 'balance',
    pretty: 'pretty',
    stable: 'stable',
    auto: 'auto',
} as const;
