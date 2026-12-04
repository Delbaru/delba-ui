import type { TextAnimate, Props as TextProps } from '../../../src/components/Text';

export const timeline = { frontend: { motion: { animate: {
    appearance: {
      when: 'in_view',
      effect: { up: {}, counter: { to: 10, start_at: { effect: 'up', progress: 0.5 } } },
    },
    hover: { effect: 'rise' },
    idle: { effect: 'glow' },
  } },  } } satisfies TextProps;

export const textChange = {
  appearance: { when: 'load', effect: 'up' },
  change: { effect: 'text_slide', by: 'character' },
} satisfies TextAnimate;

export const nativeOption = { as: 'option', children: '0', frontend: { motion: { animate: { appearance: { when: 'load', effect: 'counter', to: 5 } } },  } } satisfies TextProps;

const counter = { appearance: { when: 'load', effect: 'counter' } } as const;
const textHover = { hover: { effect: 'text_slide' } } as const;

// @ts-expect-error counter and slide hover both render the text slot
export const counterAndHover = { ...counter, ...textHover } satisfies TextAnimate;
// @ts-expect-error the hover and change effects both render the text slot
export const hoverAndChange = { ...textHover, change: { effect: 'text_reveal' } } satisfies TextAnimate;
// @ts-expect-error change has no trigger field
export const changeWithTrigger = { change: { when: 'change', effect: 'counter' } } satisfies TextAnimate;
// @ts-expect-error sequences and character swaps select different renderer modes
export const conflictingModes = { change: { effect: 'text_slide', steps: ['A', 'B'], current_step: 0, by: 'character' } } satisfies TextAnimate;
// @ts-expect-error the timeline uses a single host appearance effect
export const conflictingTimeline = { appearance: { when: 'load', effect: { up: {}, left: {} } } } satisfies TextAnimate;

export const namedFont = { font: ['body', 'inherit', 'caption'], font_size: 20 } satisfies TextProps;
// @ts-expect-error Text typography has one canonical font property.
export const legacyTypography = { variant: 'body' } satisfies TextProps;
// @ts-expect-error Motion belongs to the shared frontend mechanism door.
export const legacyMotion = { animate: { idle: { effect: 'glow' } } } satisfies TextProps;
