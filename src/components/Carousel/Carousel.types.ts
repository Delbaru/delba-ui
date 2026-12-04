import type { AspectRatioValue, GrowProps, Responsive, SizeValue, StateLinkInput } from '#core';
import type { CSSProperties, ReactNode } from 'react';
import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';
import type { MotionTime } from '../../core/base/timing';

export type OrientationKey = 'horizontal' | 'vertical';
export type Orientation = OrientationKey;
export type EffectKey = 'slide' | 'fade' | 'cube' | 'coverflow' | 'flip';
export type ScrollEffect = EffectKey;
export type NavigationKey = 'dots' | 'arrows' | 'both' | 'none';
export type Navigation = NavigationKey;
export type SlidesPerViewValue = number | 'auto';
export type Autoplay = boolean | { delay?: MotionTime; disableOnInteraction?: boolean };
export type AlignItemsKey = 'stretch' | 'center' | 'flex_start' | 'flex_end' | 'start' | 'end' | 'baseline';
export type JustifyContentKey = 'flex_start' | 'flex_end' | 'start' | 'end' | 'center' | 'space_between' | 'space_around' | 'space_evenly';
export type PeekValue = number;

export interface NavigationState {
  isBeginning: boolean;
  isEnd: boolean;
  prevDisabled: boolean;
  nextDisabled: boolean;
}

export interface Api {
  prev: () => void;
  next: () => void;
  goTo: (index: number) => void;
  getNavigationState: () => NavigationState;
}

export type ApiRef = { current: Api | null } | ((api: Api | null) => void);

export interface Props extends GrowProps {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
    };
  /** Source slide content; each child becomes one SwiperSlide. */
  children: ReactNode | ReactNode[];

  /** Stable identifier for external CarouselNav and CarouselDots. */
  carouselId?: string;

  /** Gap on desktop, mobile and tablet. */
  gap?: Responsive<number>;

  /** Visible slides on each responsive band; defaults to one. */
  slidesPerView?: Responsive<SlidesPerViewValue>;

  /** Responsive width. */
  w?: Responsive<SizeValue>;
  /** Responsive minimum width. */
  min_w?: Responsive<SizeValue>;
  /** Responsive maximum width. */
  max_w?: Responsive<SizeValue>;
  /** Responsive height. */
  h?: Responsive<SizeValue>;
  /** Responsive minimum height. */
  min_h?: Responsive<SizeValue>;
  /** Responsive maximum height. */
  max_h?: Responsive<SizeValue>;
  /** Responsive root aspect ratio. */
  ratio?: Responsive<AspectRatioValue>;

  /** Slide direction; defaults to horizontal. */
  orientation?: Responsive<OrientationKey>;

  /** Смена слайда: сдвиг (`slide`), растворение (`fade`) или объёмные `cube`, `coverflow`, `flip`. Тени объёмных эффектов выключены. */
  effect?: Responsive<EffectKey>;

  /** Enable arrows, dots, both or neither on each band. */
  navigation?: Responsive<NavigationKey>;

  /** Enable page dots on each band. */
  pagination?: Responsive<boolean>;

  /** Autoplay delay is seconds or a timing name. */
  autoplay?: Autoplay;

  /** Allow wheel navigation; defaults to false. */
  mousewheel?: Responsive<boolean>;

  /** Allow touch/pointer dragging; defaults to true. */
  drag?: Responsive<boolean>;

  /** Initial logical slide index; defaults to zero. */
  initialSlide?: Responsive<number>;

  /** Enable wrapping; defaults to false. */
  loop?: Responsive<boolean>;
  /** Center the active slide; defaults to false. */
  centeredSlides?: Responsive<boolean>;
  /** Leading track offset in design units. */
  offsetBefore?: Responsive<number>;
  /** Trailing track offset in design units. */
  offsetAfter?: Responsive<number>;
  /** Fraction of the previous slide revealed at the leading edge. */
  peekStart?: Responsive<PeekValue>;
  /** Fraction of the next slide revealed at the trailing edge. */
  peekEnd?: Responsive<PeekValue>;

  /** Slide transition duration in seconds or a timing name. */
  speed?: Responsive<MotionTime>;
  /** Инерция после броска: доля скорости, с которой лента докатывается, затем доводится к слайду. Не задано или 0 — листание по слайдам. */
  inertia?: number;

  /** Responsive root padding. */
  padding?: Responsive<number>;
  /** Slide content horizontal alignment. */
  justify?: Responsive<JustifyContentKey>;
  /** Slide content vertical alignment. */
  align?: Responsive<AlignItemsKey>;

  /** Additional class applied to each slide. */
  slide_class_name?: string;
  /** Additional class on the Swiper root. */
  wrapper_class_name?: string;
  /** Класс корня `CarouselDots`, привязанных к этой карусели. */
  /** Additional class forwarded to linked dots. */
  pagination_class_name?: string;
  /** Класс корня `CarouselNav`, привязанной к этой карусели. */
  /** Additional class forwarded to linked navigation. */
  navigation_class_name?: string;
  /** Additional carousel root class. */
  className?: string;

  /** Ленту ведёт внешняя прокрутка, а не палец: перетаскивание выключено. */
  /** Let external scrollProgress own position and disable drag. */
  scrollBased?: boolean;
  /** Положение ленты 0…1 при `scrollBased`. */
  /** External track progress from zero to one. */
  scrollProgress?: number;

  /** Inline root styles. */
  style?: CSSProperties;

  /** Shared interaction state of the carousel. */
  link_state?: StateLinkInput;
  /** Receives the mounted command API and null during cleanup. */
  apiRef?: ApiRef;
  /** Boundary notification after each navigation change. */
  onNavigationStateChange?: (state: NavigationState) => void;
  /** Called for every changed logical slide index, independently of boundary/button state. */
  /** Logical slide index notification. */
  onActiveIndexChange?: (index: number) => void;

  /** Consumer mouse-enter callback, composed with shared motion. */
  onMouseEnter?: React.MouseEventHandler<HTMLDivElement>;
  /** Consumer mouse-leave callback, composed with shared motion. */
  onMouseLeave?: React.MouseEventHandler<HTMLDivElement>;
}
