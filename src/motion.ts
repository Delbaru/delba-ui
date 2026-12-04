export {
    motionEasing,
    cubicBezier,
    type Easing,
    type Name,
    type Preset,
    type Role,
} from './core/base/easing';
export {
    type Overrides,
    type Defaults,
    type CarouselDefaults,
} from './core/base/motion-defaults';
export { motionDefaults, motionCarousel } from './core/base/motion-config';
export type {
    Margin,
    Margins,
    MarginValue,
} from './core/base/observer-margin';
import { motionEasing } from './core/base/easing';
export type {
    Options,
    Animate,
    Channels,
    OpenChannels,
    Input,
    State,
} from './core/Motion';

/** Кривые скролла: публичный словарь с автодополнением, без React и стилей. */
export const scrollEasing = {
    /** Равномерная скорость. */
    linear: motionEasing.linear,
    /** Плавный разгон и торможение. */
    ease: motionEasing.easeInOutCubic,
    /** Постепенный разгон. */
    easeIn: motionEasing.easeInCubic,
    /** Плавное торможение. */
    easeOut: motionEasing.easeOutCubic,
    /** Симметричный разгон и торможение; та же кривая, что ease. */
    easeInOut: motionEasing.easeInOutCubic,
    /** Быстрый старт и долгое мягкое торможение. */
    easeOutExpo: motionEasing.easeOutExpo,
} as const;
