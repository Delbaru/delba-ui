import type { ScrollbarOptions } from '../src/components/ScrollArea/scrollbar';
import type { Margin as ObserverMargin } from '../src/core/base/observer-margin';
import type { UiMessageOverrides } from '../src/core/base/message-defaults';
import type {
    CarouselDefaults as CarouselBehaviorDefaults,
    Overrides as MotionDefaultOverrides,
    Defaults as MotionDefaults,
} from '../src/core/base/motion-defaults';
import type {
    MotionEasingOverrides,
    Name as MotionEasingName,
    Preset as MotionEasingPreset,
} from '../src/core/base/easing';

export type MotionTiming = Readonly<Record<string, number>>;
export type MotionDistances = Readonly<Record<string, number | `${number}%`>>;

export interface UiImages {
    /** Public local API directories that next/image may fetch without visitor cookies. Include the trailing slash; default: none. */
    readonly optimizeApi?: readonly string[];
}

export interface UiMotion {
    /** Named motion durations in seconds. At least one camelCase name is required. */
    readonly timing: MotionTiming;
    /** Named reveal distances: numbers are rpx, percentages are relative to the element. */
    readonly distance?: MotionDistances;
    /** Preparation area for idle, parallax and perspective observers; px/% IntersectionObserver syntax. */
    readonly visibility?: { readonly rootMargin: ObserverMargin };
    /** Per-behavior defaults shared by CSS, JS and SSR. Durations are seconds or timing names. */
    readonly defaults?: MotionDefaultOverrides<string | number>;
    /** Shared NativeCarousel behavior; instance props override it. Numeric tuning lives in defaults.carousel. */
    readonly carousel?: Partial<CarouselBehaviorDefaults>;
    /** Discoverable motionEasing presets share their curve between CSS and JS. */
    readonly easing?: MotionEasingOverrides;
    /** Default viewport-start behavior. Percentages retain IntersectionObserver's width-relative semantics. */
    readonly inView?: { readonly rootMargin: ObserverMargin; readonly threshold: number };
    /** Default native scroll behavior; seconds, 60 Hz response coefficient, CSS offset and shared easing. */
    readonly scroll?: {
        readonly duration?: number;
        readonly minDuration?: number;
        readonly maxDuration?: number;
        readonly durationPerScreen?: number;
        readonly lerp?: number;
        readonly offset?: string | number;
        readonly easing?: MotionEasingName | MotionEasingPreset;
    };
}

/** Strict author tuple: desktop, mobile, tablet. Null preserves the base style. */
export type FrontendTuple<T> = readonly [T | null, T | null, T | null];

export interface FrontendResponsive {
    readonly mobile: { readonly minWidth: 0; readonly designWidth: number; readonly scale: 'fixed' | 'fluid' };
    readonly tablet: { readonly minWidth: number; readonly designWidth: number; readonly scale: 'fixed' | 'fluid' };
    readonly desktop: { readonly minWidth: number; readonly designWidth: number; readonly scale: 'fixed' | 'fluid'; readonly scaleLimit: number };
}

export interface FrontendFont {
    readonly family: string;
    readonly fallback: string;
    readonly faces: readonly {
        readonly src: string;
        readonly weight: number | string;
        readonly style: 'normal' | 'italic';
        readonly display: 'swap' | 'block' | 'fallback' | 'optional';
        readonly unicodeRange?: string;
    }[];
}

export interface FrontendInteractionColor {
    readonly normal: string;
    readonly hover: string;
    readonly pressed: string;
    readonly foreground: string;
}

export interface FrontendColors {
    readonly primary: FrontendInteractionColor;
    readonly secondary: FrontendInteractionColor;
    readonly surface: string;
    readonly text: string;
    readonly line: string;
    readonly error: string;
    readonly warning: string;
    readonly success: string;
    readonly info: string;
    readonly [role: string]: string | FrontendInteractionColor;
}

export interface FrontendTypography {
    /** Key of fonts, not a repeated font stack. */
    readonly font_family: FrontendTuple<string>;
    readonly font_size: FrontendTuple<number>;
    readonly font_weight: FrontendTuple<number>;
    readonly line_height: FrontendTuple<number | string>;
    readonly letter_spacing: FrontendTuple<number>;
    readonly text_transform: FrontendTuple<'none' | 'uppercase' | 'lowercase' | 'capitalize' | 'full-width'>;
}

export type FrontendPadding = number | readonly [number, number] | readonly [number, number, number, number];
export type FrontendLine = readonly [number, string] | readonly [number, string, string];
export interface FrontendGeometry {
    readonly spaces?: Readonly<Record<string, number>>;
    readonly dimensions: Readonly<Record<string, number>>;
    readonly positions: Readonly<Record<string, number>>;
    readonly radii: Readonly<Record<string, number>>;
    readonly padding: Readonly<Record<string, FrontendPadding>>;
    readonly lines: Readonly<Record<string, FrontendLine>>;
    readonly shadows: Readonly<Record<string, string>>;
}

/** Complete owner-resolved motion settings for rendering and generation. */
export interface FrontendMotion extends UiMotion {
    readonly distance: MotionDistances;
    readonly defaults: MotionDefaults<string | number>;
    readonly carousel: CarouselBehaviorDefaults;
    readonly easing: Required<MotionEasingOverrides>;
    readonly visibility: { readonly rootMargin: ObserverMargin };
    readonly inView: { readonly rootMargin: ObserverMargin; readonly threshold: number };
    readonly scroll: {
        readonly duration?: number;
        readonly minDuration: number;
        readonly maxDuration: number;
        readonly durationPerScreen: number;
        readonly lerp: number;
        readonly offset: string | number;
        readonly easing: MotionEasingName | MotionEasingPreset;
    };
}

/** One complete resolved visual contract per application. Paths belong to its explicit host root. */
export interface FrontendConfig {
    /** Default canonical delivery preserves the native helper's stylesheet contract.
     * Surface delivery additionally requires the Next resource owner and a certified CSS inventory. */
    readonly presetDelivery?: 'canonical' | 'surface';
    /** Registered workspace navigation definitions; runtime instances belong to their hosts. */
    readonly navigation?: readonly import('../src/core/Navigation/Definition').Registration[];
    readonly responsive: FrontendResponsive;
    readonly fonts: Readonly<Record<string, FrontendFont>> & { readonly primary: FrontendFont };
    readonly colors: FrontendColors;
    readonly gradients: Readonly<Record<string, string>>;
    readonly typography: Readonly<Record<string, FrontendTypography>> & {
        readonly body: FrontendTypography;
        readonly caption: FrontendTypography;
        readonly micro: FrontendTypography;
        readonly title: FrontendTypography;
    };
    readonly geometry: FrontendGeometry;
    readonly motion: FrontendMotion;
    /** Numeric variable lengths are RPX; unitless coefficients, weights and layers are strings. */
    readonly variables: Readonly<Record<string, string | number | FrontendTuple<string | number>>>;
    readonly scrollbar: Required<Readonly<ScrollbarOptions>>;
    readonly images?: UiImages;
    readonly messages?: UiMessageOverrides;
}

/** Overrides for the shared motion policies. Visual theme roles remain explicit. */
export type FrontendMotionSettings = Omit<UiMotion, 'timing' | 'visibility' | 'inView'> & {
    readonly timing?: MotionTiming;
    readonly visibility?: Partial<NonNullable<UiMotion['visibility']>>;
    readonly inView?: Partial<NonNullable<UiMotion['inView']>>;
};

/** Application choices. The Frontend owner resolves omitted motion and scrollbar settings. */
export type FrontendSettings = Omit<FrontendConfig, 'motion' | 'scrollbar'> & {
    readonly motion?: FrontendMotionSettings;
    readonly scrollbar?: Readonly<ScrollbarOptions>;
};

export { defaultMotion } from './visual/default-motion';
// Author settings must load before any application projections exist.
export { motionEasing } from '../src/core/base/easing';
