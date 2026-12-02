import './styles.scss';
export type { DisclosureCollapseOptions } from './core/Disclosure';
export * from './core/Preset';
export { TooltipScope, useTooltipScope } from './core/Popup/Popup';
export { useDuration } from './core/Duration';
export type {
    DurationOptions,
    DurationController,
    DurationInputProps,
    DurationUnit,
} from './core/Duration';
export * from './core/RichEditor';
export * from './components/Accordion';
export * from './components/Button';
export * from './components/Calendar';
export * from './components/Carousel';
export * from './components/Carousel/CarouselDots';
export * from './components/Carousel/CarouselNav';
export * from './components/Checkbox';
export * from './components/ChoiceButtons';
export * from './components/ColorPicker';
export * from './components/Dropdown';
export * from './components/DurationPicker';
export * from './components/Flex';
export * from './components/Grid';
export * from './components/GradientBorder';
export * from './components/Icon';
export * from './components/Img';
export * from './components/Input';
export * as phoneMask from './core/fields/phone';
// Формат адреса нужен и снаружи — форме, которая гасит кнопку до полного ввода. Отдаём тот же,
// которым проверяет само поле: две копии правила расходятся на первом же уточнении.
export { EMAIL_REGEX } from './validation';
export * from './components/Marquee';
export * from './components/MediaDropDown';
export * from './components/Modal';
export * from './components/Toast';
export * from './components/Radio';
export * from './components/RichText';
export * from './components/RichTextarea';
export * from './components/Section';
export * from './components/ScrollArea';
export * from './components/Skeleton';
export * from './components/Select';
export type { AlignSelfProps, AlignSelfValue } from './core/base/shared-props';
export type {
    FieldValueChangeDetails,
    FieldValueChangeHandler,
    FieldValueChangeReason,
} from './core/base/field-value';
export * from './components/SwitchButton';
export * from './components/TabTrack';
export * from './components/Text';
export * from './components/Textarea';
export * from './components/Tooltip';
export * from './core/treePath';
export * from './components/Video';
export * from './components/VideoPlayer';
export {
    assetUrl,
    BREAKPOINT,
    createHandles,
    composeEventHandlers,
    cx,
    focusWhenReady,
    focusableElements,
    preserveFocus,
    MEDIA_QUERY,
    motion,
    Transition,
    mergeComponentStates,
    MOTION_END_BUFFER_MS,
    prefersReducedMotion,
    registerScrollProvider,
    resolveSeedField,
    resolveResponsive,
    scrollTo,
    unregisterScrollProvider,
    type EntityHandle,
    type FocusTarget,
    type FocusWhenReadyOptions,
    type HandlesRegistry,
    type HandlesShape,
    type TransitionResult,
    type TransitionStatus,
    type TransitionStep,
    type TransitionTime,
    type ScrollProviderApi,
    type ScrollResult,
    type ScrollTarget,
    type ScrollToOptions,
    type SeedField,
    type SeedFieldInput,
} from './core';
export { clamp, clamp01 } from './core/utils';
export { pad, pluralize, type PluralForms } from './core/base/text-format';
export { createUrl, createBrowserUrl, installBrowserUrl, type BrowserUrl } from './core/base/url';

// Хуки и типы, которые нужны D-компонентам и страницам проекта.
export { calendar } from './core/Calendar/Calendar';
export type { CalendarGridOptions } from './core/Calendar/Calendar';
export type { CalendarDay, CalendarOptions } from './core/Calendar/useCalendar';
export { useEdit, useEditActivity } from './core/Edit';
export type { EditController, EditElement, EditOptions, EditState, EditSubmission } from './core/Edit';
export { SMOOTH_SCROLL_IGNORE } from './core/Scroll/Smooth';
export type {
    SmoothOptions,
    SmoothScrollApi,
    SmoothScrollTarget,
    SmoothScrollToOptions,
    SmoothScrollEasing,
    SmoothScrollOffset,
} from './core/Scroll/Smooth';
export {
    useOutsideDismiss,
    type DismissRef,
    type OutsideDismissInsideProps,
    type UseOutsideDismissOptions,
} from './hooks/useOutsideDismiss';
export {
    useAnchoredFloating,
    type FloatingAlign,
    type FloatingAnchorPoint,
    type FloatingPlacement,
    type FloatingStrategy,
} from './hooks/useAnchoredFloating';
export {
    useFloatingSurface,
    type FloatingDismissReason,
    type UseFloatingSurfaceOptions,
} from './hooks/useFloatingSurface';
export {
    useTooltip,
    type UseTooltipOptions,
    type UseTooltipResult,
    type TooltipBubbleProps,
} from './hooks/useTooltip';
export { useMediaQuery } from './hooks/useMediaQuery';
export { useScroll } from './hooks/useScroll';
export { useUrl } from './hooks/useUrl';
export type { ScrollSnapshot, ScrollState, ScrollWatchOptions } from './core/base/scroll-direction';
export {
    InteractionScope,
    useInteractionActivity,
    type InteractionScopeProps,
} from './core/InteractionScope';
export { useAnimationVisibility } from './hooks/useAnimationVisibility';
export type { CollapseHandle } from './hooks/useCollapseMotion';
export type { CollapseControls } from './hooks/useCollapseControls';
export type { CollapseOptions } from './components/Collapse/CollapseWrap';
export { useInView, type UseInViewOptions } from './core/useInView';
export type {
    ComponentStateValue,
    GrowProps,
    ShrinkProps,
    LayoutSpaceProps,
    RadiusPropsShort,
    ResponsiveValue,
    SizePropsShort,
} from './core';
export { useMergedRefs } from './core/useMergedRefs';
export type { TextRole, TextVariantName } from './core/base/typography';
export { isAppearanceAnimate, isInViewAnimate, isOpenAnimate } from './core/reveal/reveal';
export type {
    AppearanceAnimate,
    InViewAnimate,
    OpenAnimate,
    RevealConfig,
    RevealKey,
    RevealOptions,
} from './core/reveal/reveal';
export type { MotionTime, MotionTimingName } from './core/base/timing';
export type { MotionDistance, MotionDistanceName } from './core/base/distance';
export type { HoverTransformOptions, HoverTransformValues } from './core/base/hover-motion';
export type { MotionChannels, OpenMotionChannels } from './core/Motion';
export * from './components/PhoneField';

export { useScrollProgress, type ScrollProgressOptions } from './hooks/useScrollProgress';
export {
    PageTransition,
    type PageTransitionProps,
    type PageTransitionAnimate,
} from './components/PageTransition';
export {
    ActionInvocationProvider,
    useActionInvocation,
    type ActionInvocationResult,
    type ActionFailureContext,
    type ActionFailureHandler,
    type ActionCancellationPredicate,
    type ActionInvocationOptions,
    type ActionInvocationController,
} from './hooks/useActionInvocation';
export {
    beginPointerGesture,
    type PointerGestureStart,
    type PointerGestureResult,
    type PointerGestureEndReason,
    type PointerGestureOptions,
    type PointerGestureSession,
} from './core/base/pointer-gesture';

export { ui } from './ui';
export { NavigationGuardScope, useNavigationGuard, useNavigationAttempt, type NavigationAttempt } from './core/Navigation/Guard';
export type {
    NavigationDefinition,
    NavigationRegistration,
    NavigationRegistry,
    NavigationField,
    NavigationFields,
    NavigationController,
    NavigationScopeProps,
    NavigationInstance,
    NavigationOutcome,
    NavigationTransition,
    NavigationRoute,
} from './core/Navigation';
export type {
    LayoutActive,
    LayoutArea,
    LayoutAreas,
    LayoutOptions,
    LayoutController,
    LayoutRegistry,
    LayoutScopeProps,
    LayoutResizeBinding,
} from './core/WorkspaceLayout';
export { useFormField } from './core/Form';
export type {
    DraftStorage,
    DraftConflicts,
    FormOptions,
    FormController,
    FormScope,
    FormErrors,
    ActionOptions,
} from './core/Form';

export type {
    CollectionDefinition,
    CollectionController,
    CollectionScope,
    CollectionItem,
    CollectionOptions,
    CollectionCheckController,
    CollectionCheckOptions,
} from './core/Collection';

export { applyCheckRange, checkRangeItems } from './core/Collection';

export type { ScrollOptions, FeedBoundary, FeedEdge, FeedEdges, FeedScrollOptions, FeedTarget, FeedResource, FeedBindingOptions } from './core/Scroll';
export { defineLayout } from './core/WorkspaceLayout';
export type { SurfaceAnimate, SurfaceFillHover, SurfaceIdleGlow } from './core/Motion';
export type { ScrollbarOptions } from './components/ScrollArea/scrollbar';
export type { CollapseDoor, CollapseDoorOptions } from './core/Collapse/Collapse';

export { renderAsyncContent, type AsyncOptions, type AsyncSnapshot, type AsyncContentOptions } from './core/Async/Async';
export { asyncSourceState, isAsyncEmpty, type AsyncSource } from './core/Async/State';
export { asyncResourcesState, type AsyncSelection, type AsyncResources, type AsyncValues } from './core/Async/State';
export { SurfaceScope, useSurface, useSurfaceActive, useSurfaceVisible } from './core/Surface';
export { useAsyncPresence } from './core/Async/Presence';
export { syncAsyncPhase, completeAsyncPhase, type AsyncPhase } from './core/Async/Phase';

export { ContextPopup, type ContextPoint } from './core/Popup/Context';
export type { TooltipPopup, PopupOptions, PopupPlacement, MenuPosition } from './core/Popup/Popup';

export { createDraft, receiveDraft, type FieldEquality } from './core/Form/Draft';
export { useDraft, type DraftOptions } from './core/Form/useDraft';
export { reconcileDraftValue, sameDraftValue, snapshotDraftValue } from './core/Form/DraftValue';
