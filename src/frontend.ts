import * as DisclosureController from './core/Disclosure/Disclosure';
import * as DisclosureContract from './core/Disclosure/Disclosure.types';
import * as FeedEdgeContract from './core/Scroll/Edges';
import * as ScrollContract from './core/Scroll/Surface';
import * as SmoothMathContract from './core/Scroll/Smooth/smooth-scroll';
import * as SmoothContract from './core/Scroll/Smooth/types';
import * as DurationContract from './core/Duration/Duration.types';
import * as EditContract from './core/Edit/Edit.types';
import * as CalendarGridContract from './core/Calendar/Calendar';
import * as CalendarOptionsContract from './core/Calendar/useCalendar';
import * as CollectionContract from './core/Collection/Collection';
import * as Popup from './core/Popup/Popup';
import * as Async from './core/Async/Async';
import * as AsyncState from './core/Async/State';
import * as AsyncPhase from './core/Async/Phase';
import { useAsyncPresence } from './core/Async/Presence';
import * as Collection from './core/Collection';
import * as CollectionCheck from './core/Collection/useCollectionCheck';
import * as Disclosure from './core/Disclosure';
import * as Element from './core/Element';
import * as Calendar from './core/Calendar';
import * as Edit from './core/Edit';
import * as Duration from './core/Duration';
import * as Scroll from './core/Scroll';
import * as Feed from './core/Scroll/Feed';
import * as FeedResource from './core/Scroll/FeedBinding';
import * as Collapse from './core/Collapse/Collapse';
import * as Surface from './core/Surface';
import { toast as showToast } from './components/Toast/Toast.channel';
import { useToast } from './components/Toast/ToastProvider';
import * as Toast from './components/Toast/Toast.types';
import * as ToastProviderContract from './components/Toast/ToastProvider/ToastProvider.types';
import * as CalendarProps from './components/Calendar/Calendar.types';
import * as ElementOptions from './core/Element/Element';
import type {} from '#frontend-generated/Navigation/Registry.generated';
import { useTooltip } from './hooks/useTooltip';
import * as TooltipContract from './hooks/useTooltip';
import { useMediaQuery } from './hooks/useMediaQuery';
import { query as mediaQuery } from './core/base/breakpoints';
import { useScroll } from './hooks/useScroll';
import { useScrollProgress } from './hooks/useScrollProgress';
import { scrollTo, registerScrollProvider, unregisterScrollProvider } from './core/base/scroll';
import { richEditorClasses, richEditorTheme } from './core/RichEditor';
import * as RichEditorContract from './core/RichEditor/RichEditor';
import * as PopupContext from './core/Popup/Context';

export { form, action } from './client/Frontend';
export { navigation } from '#core/Navigation';
export { layout } from '#core/WorkspaceLayout';
export * as icon from './components/Icon';
export * as motion from './motion';
export * as preset from './core/Preset';
export { classes } from './core/base/cn';
export * as events from './core/composeEventHandlers';
export * as pointer from './core/base/pointer-gesture';
export * as transition from './core/base/transition';
export * as phone from './core/fields/phone';
export * as validation from './validation';
export {
    assetUrl,
    BREAKPOINT,
    createHandles,
    focusWhenReady,
    focusableElements,
    preserveFocus,
    mergeComponentStates,
    MOTION_END_BUFFER_MS,
    prefersReducedMotion,
    resolveSeedField,
} from './core';
export { clamp, clamp01 } from './core/utils';
export { pad, pluralize } from './core/base/text-format';
export { createUrl, createBrowserUrl, installBrowserUrl } from './core/base/url';
export { getRoundedTreePath } from './core/treePath';
export { useOutsideDismiss } from './hooks/useOutsideDismiss';
export { useAnchoredFloating } from './hooks/useAnchoredFloating';
export { useFloatingSurface } from './hooks/useFloatingSurface';
export { useUrl } from './hooks/useUrl';
export { useInteractionActivity } from './core/InteractionScope';
export { useAnimationVisibility } from './hooks/useAnimationVisibility';
export { useInView } from './core/useInView';
export { useMergedRefs } from './core/useMergedRefs';
export { useCountUp } from './components/Text/animations/counter/useCountUp';
export { createCarouselController } from './components/NativeCarousel/controller';
export { useCarouselController, useCarouselSnapshot } from './components/NativeCarousel/useCarouselController';
export { synchronizeCarousels } from './components/NativeCarousel/sync';
export { useVideoPlayer, createVideoPlayerController } from './components/VideoPlayer/useVideoPlayer';
export { useSyncedPlayers } from './components/VideoPlayer/useSyncedPlayers';
export { usePointerRatio } from './components/VideoPlayer/usePointerRatio';
export { scrollbarProps } from './components/ScrollArea/scrollbar';
export { normalizeSvgAssetPath, resolveSvgAssetSource } from './core/base/svg-asset';
export { useModal, useModalAction } from './components/Modal/ModalProvider';
export { isRichRole, resolveRole, roleClassKeys, isTextVariantName, tagDefaultRole, textVariantClasses, RICH_ROLES } from './components/RichText/roles';
export { default as richTextClasses } from './components/RichText/LexicalText.module.scss';

export namespace media {
    export const use = useMediaQuery;
    export const query = mediaQuery;
}

export namespace editor {
    export const classes = richEditorClasses;
    export const theme = richEditorTheme;
    
    
}

export namespace surface {
    export const Scope = Surface.SurfaceScope;
    export const use = Surface.useSurface;
    export const active = { use: Surface.useSurfaceActive };
    export const visible = { use: Surface.useSurfaceVisible };
}

export namespace popup {
    export const use = Popup.usePopup;
    export namespace tooltip {
        export const use = useTooltip;
        export const Scope = Popup.TooltipScope;
        export const useScope = Popup.useTooltipScope;
        
        
        
    }
    
    
    
    
    
}

export namespace async {
    export const use = Async.useAsync;
    export const render = Async.renderAsyncContent;
    
    
    
    export const sourceState = AsyncState.asyncSourceState;
    export const resourcesState = AsyncState.asyncResourcesState;
    export const isEmpty = AsyncState.isAsyncEmpty;
    export const presence = { use: useAsyncPresence };
    export const phase = { sync: AsyncPhase.syncAsyncPhase, complete: AsyncPhase.completeAsyncPhase };
    
    
    
    
    
}

export namespace collection {
    export const define = Collection.defineCollection;
    export const use = Collection.useCollection;
    export const item = { use: Collection.useCollectionItem };
    export namespace check {
        export const use = Collection.useCollectionCheck;
        export const applyRange = Collection.applyRange;
        export const items = Collection.items;
        
        
    }
    
    
    
    
    
}

export namespace calendar {
    export const use = Calendar.useCalendar;
    export const toUtcDate = Calendar.calendar.toUtcDate;
    export const parseDate = Calendar.calendar.parseDate;
    export const today = Calendar.calendar.today;
    export const monthOf = Calendar.calendar.monthOf;
    export const addDays = Calendar.calendar.addDays;
    export const shiftMonth = Calendar.calendar.shiftMonth;
    export const isWeekend = Calendar.calendar.isWeekend;
    export const isWithinBounds = Calendar.calendar.isWithinBounds;
    export const openingMonth = Calendar.calendar.openingMonth;
    export const weekStart = Calendar.calendar.weekStart;
    export const monthGrid = Calendar.calendar.monthGrid;
    export const groupItems = Calendar.calendar.groupItems;
    export const focusDate = Calendar.calendar.focusDate;
    
    
    
    
}

export namespace edit {
    export const use = Edit.useEdit;
    export const activity = { use: Edit.useEditActivity };
    
    
    
    
    
}

export namespace duration {
    export const use = Duration.useDuration;
    
    
    
    
}

export namespace scroll {
    export const use = useScroll;
    export const progress = { use: useScrollProgress };
    export const to = scrollTo;
    export const register = registerScrollProvider;
    export const unregister = unregisterScrollProvider;
    export namespace feed {
        export const use = Scroll.useFeedScroll;
        export const resource = { use: Scroll.useFeedBinding };
        
        
        
        
    }
    export namespace smooth {
        export const use = Scroll.useScopedSmoothScroll;
        export const ignore = Scroll.SMOOTH_SCROLL_IGNORE;
        
        
        
        
        
        
    }
    
    
    
    
}

export namespace collapse {
    export const use = Collapse.useCollapse;
    
    
    
}

export namespace disclosure {
    export const define = Disclosure.defineDisclosure;
    export const use = Disclosure.useDisclosure;
    export const item = { use: Disclosure.useDisclosureItem };
    
    
    
}

export namespace element {
    export const use = Element.useElement;
    
}

export namespace toast {
    export const show = showToast;
    export const use = useToast;
    
    
    
    
}

// These module namespaces are erased: component contracts add no runtime objects or component aliases.
export type * as accordion from './components/Accordion';
export type * as button from './components/Button';
export type * as checkbox from './components/Checkbox';
export type * as choiceButtons from './components/ChoiceButtons';
export type * as colorPicker from './components/ColorPicker';
export type * as carousel from './components/Carousel';
export type * as dropdown from './components/Dropdown';
export type * as durationPicker from './components/DurationPicker';
export type * as flex from './components/Flex';
export type * as grid from './components/Grid';
export type * as gradientBorder from './components/GradientBorder';
export type * as img from './components/Img';
export type * as input from './components/Input';
export type * as marquee from './components/Marquee';
export type * as mediaDropdown from './components/MediaDropDown';
export type * as modal from './components/Modal';
export type * as nativeCarousel from './components/NativeCarousel';
export type * as pageTransition from './components/PageTransition';
export type * as phoneField from './components/PhoneField';
export type * as radio from './components/Radio';
export type * as richText from './components/RichText';
export type * as richTextarea from './components/RichTextarea';
export type * as scrollArea from './components/ScrollArea';
export type * as section from './components/Section';
export type * as select from './components/Select';
export type * as skeleton from './components/Skeleton';
export type * as switchButton from './components/SwitchButton';
export type * as tabTrack from './components/TabTrack';
export type * as text from './components/Text';
export type * as textarea from './components/Textarea';
export type * as tooltip from './components/Tooltip';
export type * as video from './components/Video';
export type * as videoPlayer from './components/VideoPlayer';

export declare namespace editor {
    export import Props = RichEditorContract.Props;
    export import ContentProps = RichEditorContract.ContentProps;
}

export declare namespace popup.tooltip {
    export import Options = TooltipContract.Options;
    export import Result = TooltipContract.Result;
    export import Props = TooltipContract.Props;
}

export declare namespace popup {
    export import Options = Popup.Options;
    export import Placement = Popup.Placement;
    export import Tooltip = Popup.Tooltip;
    export import MenuPosition = Popup.MenuPosition;
    export import Point = PopupContext.Point;
}

export declare namespace async {
    export import Options = Async.Options;
    export import Snapshot = Async.Snapshot;
    export import ContentOptions = Async.ContentOptions;
    export import Source = AsyncState.Source;
    export import Resources = AsyncState.Resources;
    export import Values = AsyncState.Values;
    export import Selection = AsyncState.Selection;
    export import Phase = AsyncPhase.Phase;
}

export declare namespace collection.check {
    export import Options = CollectionCheck.Options;
    export import Controller = CollectionCheck.Controller;
}

export declare namespace collection {
    export import Definition = CollectionContract.Definition;
    export import Controller = CollectionContract.Controller;
    export import Scope = CollectionContract.Scope;
    export import Item = CollectionContract.Item;
    export import Options = CollectionContract.Options;
}

export declare namespace calendar {
    export import Props = CalendarProps.Props;
    export import Options = CalendarOptionsContract.Options;
    export import Day = CalendarOptionsContract.Day;
    export import GridOptions = CalendarGridContract.GridOptions;
}

export declare namespace edit {
    export import Options = EditContract.Options;
    export import Controller = EditContract.Controller;
    export import State = EditContract.State;
    export import Submission = EditContract.Submission;
    export import Element = EditContract.Element;
}

export declare namespace duration {
    export import Options = DurationContract.Options;
    export import Controller = DurationContract.Controller;
    export import Unit = DurationContract.Unit;
    export import InputProps = DurationContract.InputProps;
}

export declare namespace scroll.feed {
    export import Boundary = FeedEdgeContract.Boundary;
    export import Edge = FeedEdgeContract.Edge;
    export import Edges = FeedEdgeContract.Edges;
    export import Options = Feed.Options;
    export import Target = Feed.Target;
    export import Resource = FeedResource.Resource;
    export import BindingOptions = FeedResource.Options;
}

export declare namespace scroll.smooth {
    export import Options = SmoothContract.Options;
    export import Controller = SmoothContract.Controller;
    export import Target = SmoothContract.Target;
    export import ToOptions = SmoothContract.ToOptions;
    export import Easing = SmoothMathContract.Easing;
    export import Offset = SmoothMathContract.Offset;
}

export declare namespace scroll {
    export import Options = ScrollContract.Options;
}

export declare namespace collapse {
    export import Input = Collapse.Input;
    export import Controller = Collapse.Controller;
    export import Options = Collapse.Options;
}

export declare namespace disclosure {
    export import Props = DisclosureContract.Props;
    export import ItemProps = DisclosureContract.ItemProps;
    export import Controller = DisclosureController.Controller;
}

export declare namespace element {
    export import Options = ElementOptions.Options;
}

export declare namespace toast {
    export import Options = Toast.Options;
    export import Tone = Toast.Tone;
    export import Action = Toast.Action;
    export import Api = Toast.Api;
}

export declare namespace toast.provider {
    export import Props = ToastProviderContract.Props;
}

export { beginFrontendSpan, observeNetwork, uniqueResourceTiming, observeDocumentNavigation, beginScreenOpening, observeBrowserWindow, reactRenderObserver, PerformanceBoundary, createFrontendDebugBridge } from './client/Frontend';
export type { FrontendMeasurement, FrontendDebugCapture, FrontendObservation, FrontendObservationBatch } from './client/Frontend';
