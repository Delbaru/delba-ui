import '../../styles.scss';
export { NativeCarousel } from './NativeCarousel';

export { createCarouselController } from './controller';
export type { NativeCarouselController, NativeCarouselSnapshot } from './controller';
export { useCarouselController, useCarouselSnapshot } from './useCarouselController';
export type { NativeSlidesPerView } from './geometry';
export { CarouselDots } from '../Carousel/CarouselDots';
export { CarouselNav } from '../Carousel/CarouselNav';
export { CarouselProgress } from './CarouselProgress';
export { CarouselTimer } from './CarouselTimer';
export { synchronizeCarousels } from './sync';
export type { CarouselSynchronizationOptions } from './sync';
export type { CarouselPlaybackSnapshot } from './playback';
export type { NativeCarouselInertiaOptions } from './inertia';

export type { Props } from './NativeCarousel.types';
export type * as progress from './CarouselProgress/CarouselProgress.types';
export type * as timer from './CarouselTimer/CarouselTimer.types';
