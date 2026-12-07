import type { OpenChannels as OpenMotionChannels } from '#core/Motion';

export const DROPDOWN_DEFAULTS = {
  offset: 8,
  viewportPadding: 8,
  panel: { appearance: { when: 'open', effect: 'up', distance: 4, duration: 'fast' } },
  backdrop: { appearance: { when: 'open', effect: 'fade', duration: 'fast' } },
} as const satisfies {
  offset: number;
  viewportPadding: number;
  panel: OpenMotionChannels;
  backdrop: OpenMotionChannels;
};
