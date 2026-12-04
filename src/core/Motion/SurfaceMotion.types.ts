import type { FlexContentAnimate } from '../../hooks/contentMotion';
import type { ParallaxInput } from '../../hooks/useParallaxMotion';
import type { Perspective3dInput } from '../../hooks/usePerspective3dMotion';
import type { HoverTransformOptions } from '../base/hover-motion';
import type { MotionTime } from '../base/timing';
import type { AppearanceAnimate, OpenAnimate } from '../reveal/reveal';

export interface ChannelExtensions {
  appearance?: object;
  hover?: object;
  idle?: object;
  change?: object;
}

type Extension<Effects, Channel extends PropertyKey> = Channel extends keyof Effects ? Effects[Channel] : never;
type TriggeredEffect<Effect> = Effect & { when?: never };

export type Channels<Effects extends ChannelExtensions = {}> = {
  appearance?: AppearanceAnimate | Extension<Effects, 'appearance'>;
  hover?: TriggeredEffect<HoverTransformOptions | FillHover | Extension<Effects, 'hover'>> | false;
  idle?: TriggeredEffect<IdleGlow | Extension<Effects, 'idle'>> | false;
  change?: TriggeredEffect<Extension<Effects, 'change'>>;
};

export interface Input {
  appearance?: unknown;
  hover?: unknown;
  idle?: unknown;
  change?: unknown;
}

export type OpenChannels = Channels<{ appearance: OpenAnimate }>;

export interface State {
  open?: boolean;
}

export interface FillHover {
  /** Background fill rises inside the surface on hover or keyboard focus. */
  effect: 'rise';
  /** CSS color or gradient. Defaults to the theme's primary foreground. */
  fill?: string;
  duration?: MotionTime;
}

export interface IdleGlow {
  /** The halo blends between colors while keeping its size. */
  effect: 'glow';
  color?: string;
  color_to?: string;
  strength?: number;
  duration?: MotionTime;
}

export type Animate = Channels<{ change: FlexContentAnimate }>;

export interface Options {
  animate?: Input;
  perspective_3d?: Perspective3dInput;
  parallax?: ParallaxInput;
  open?: boolean;
  disabled?: boolean;
}

export interface Effects {
  glow: boolean;
}
