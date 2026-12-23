import * as Element from './core/Element';
import * as ElementOptions from './core/Element/Element';
import type {} from '#frontend-generated/Navigation/Registry.generated';
import { useMediaQuery } from './hooks/useMediaQuery';
import { query as mediaQuery } from './core/base/breakpoints';
import { richEditorClasses, richEditorTheme } from './core/RichEditor';
import * as RichEditorContract from './core/RichEditor/RichEditor';

export { calendar, duration, edit, disclosure, collapse, collection } from './client/Controls';
export { popup, toast, async } from './client/Feedback';
export { scroll } from './client/Scroll';
export { surface } from './client/Surface';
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

export namespace element {
    export const use = Element.useElement;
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

export declare namespace element {
    export import Options = ElementOptions.Options;
}

export { beginFrontendSpan, observeNetwork, uniqueResourceTiming, observeDocumentNavigation, beginScreenOpening, observeBrowserWindow, reactRenderObserver, PerformanceBoundary, createFrontendDebugBridge } from './client/Frontend';
export type { FrontendMeasurement, FrontendDebugCapture, FrontendObservation, FrontendObservationBatch } from './client/Frontend';
