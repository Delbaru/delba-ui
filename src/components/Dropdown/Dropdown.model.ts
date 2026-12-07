'use client';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import {
  compose as composeEventHandlers,
  preserveFocus as keepFocus,
  stateProps,
  useMergedRefs,
  type WithRef,
} from '#core';
import { useFloatingSurface } from '../../hooks/useFloatingSurface';
import { useCollapseState } from '../../hooks/useCollapseState';
import { useOpenPresence } from '../../hooks/useOpenPresence';
import { isOpenAnimate } from '../../core/reveal/reveal';
import type { CollapseSettings } from '../Collapse/CollapseWrap';
import { dropdownKeyboard } from './Dropdown.keyboard';
import { dropdownLayout } from './Dropdown.layout';
import { composeDropdownTriggerClick } from './trigger';
import { useInteractionActivity } from '../../core/InteractionScope';
import type { Props, ChangeReason as DropdownChangeReason } from './Dropdown.types';
import { DROPDOWN_DEFAULTS } from './Dropdown.config';
import { useSurfaceActive } from '../../core/Surface';
import { useSurfaceAdmission } from '../../core/Surface/Admission';

const NO_VARIABLES: readonly `--${string}`[] = [];
const focusVisible = (target: HTMLElement | null | undefined) => {
  if (target?.isConnected && !target.closest('[hidden], [inert], [aria-hidden="true"]')) target.focus({ preventScroll: true });
};
export const DropdownAncestors = createContext<readonly string[]>([]);

export function useDropdown({
        frontend,
        ref,
        trigger,
        anchorRef: externalAnchorRef,
        point,
        initialFocus,
        focusRegions = [],
        closeOn,
        keyboard = 'menu',
        preserveFocus = false,
        returnFocus,
        surfaceRef: externalSurfaceRef,
        children,
        panel = {},
        backdrop,
        open: controlledOpen,
        defaultOpen = false,
        onOpenChange,
        className,
        style,
        state,
        onKeyDown,
        onBlur,
        blockOutsideClick = false,
        ...rootProps
    }: WithRef<Props, HTMLDivElement>) {
    const collapse = resolveCollapseOptions(frontend?.collapse);
  const admission = useSurfaceAdmission();
  const external = !trigger;
  const {
    side = 'start',
    offset = DROPDOWN_DEFAULTS.offset,
    portal = external,
    matchTriggerWidth = false,
    keepMounted = true,
    inheritVariables = NO_VARIABLES,
    frontend: panelFrontend,
    anchorRef: geometryAnchorRef,
    viewportPadding = DROPDOWN_DEFAULTS.viewportPadding,
    strategy = 'document',
    placement = 'bottom',
    boundaryRef,
    ...panelProps
  } = panel;
  const panelCollapse = resolveCollapseOptions(panelFrontend?.collapse);
  const panelAnimate = panelFrontend?.motion?.animate ?? DROPDOWN_DEFAULTS.panel;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const requestedOpen = controlledOpen ?? internalOpen;
  const rootCollapse = useCollapseState(collapse ?? { open: true });
  const { defaultOpen: _defaultCollapseOpen, ...collapseSettings } = collapse ?? {};
  const disabled =
    trigger?.props.disabled ||
    trigger?.props['aria-disabled'] === true ||
    trigger?.props['aria-disabled'] === 'true';
  const intent = requestedOpen && !disabled && rootCollapse.open;
  const openAnimate = isOpenAnimate(panelAnimate?.appearance);
  const presence = useOpenPresence(intent, openAnimate);
  const [collapsePresent, setCollapsePresent] = useState(false);
  const collapseTransition = useRef<Parameters<NonNullable<CollapseSettings['onTransition']>>[0] | null>(null);
  useLayoutEffect(() => () => { collapseTransition.current = null; }, []);
  // Closing presence still owns a visible portal. Fully closed menus need only
  // the stable admission capability, not Surface boolean broadcasts.
  const surfaceActive = useSurfaceActive(Boolean(intent || presence.present || collapsePresent));
  const blocked = disabled || !rootCollapse.open || !surfaceActive;
  const open = intent && surfaceActive;
  useInteractionActivity(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const setSurfaceRef = useMergedRefs(surfaceRef, externalSurfaceRef, presence.ref);
  const pointRef = useRef<HTMLElement | null>(null);
  // A closed point menu retains its document and opener through the closing commit.
  if (point !== null) {
    pointRef.current = point?.target ?? (typeof document === 'undefined' ? null : document.body);
  }
  const geometryRef = externalAnchorRef ?? (point !== undefined ? pointRef : geometryAnchorRef ?? anchorRef);
  const focusOnOpen = useRef<'first' | 'last' | null>(null);
  const closeFocusPolicy = useRef<'restore' | 'preserve' | null>(null);

  const scopeRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [rootNode, setRootNode] = useState<HTMLDivElement | null>(null);
  const setRootRef = useMergedRefs<HTMLDivElement>(rootRef, ref, setRootNode);
  const setPanelRef = useMergedRefs(panelRef, external ? ref : undefined);
  const [gapPixels, setGapPixels] = useState(0);
  const generatedId = useId();
  const id = external ? (rootProps.id ?? generatedId) : generatedId;
  const parentIds = useContext(DropdownAncestors);
  const ownIds = useMemo(() => [...parentIds, id], [parentIds, id]);

  useLayoutEffect(() => {
    const triggerNode = Array.from(rootRef.current?.children ?? []).find(
      node => !node.matches('[data-reveal-skip][aria-hidden="true"]'),
    );
    const owner = rootRef.current?.ownerDocument.defaultView;
    anchorRef.current =
      owner && triggerNode instanceof owner.HTMLElement
        ? triggerNode.matches('button, a[href], [tabindex]')
          ? triggerNode
          : (triggerNode.querySelector<HTMLElement>('button, a[href], [tabindex]') ?? triggerNode)
        : null;
  });

  const changeOpen = (next: boolean, reason: DropdownChangeReason = 'trigger') => {
    if (next === requestedOpen || (next && (blocked || !admission.isActive()))) return;
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next, reason);
  };
  const committedClose = useRef({ open, changeOpen });
  useInsertionEffect(() => { committedClose.current = { open, changeOpen }; });
  const close = useCallback((reason: DropdownChangeReason = 'content') => {
    focusOnOpen.current = null;
    const current = committedClose.current;
    if (!current.open) return;
    const panel = panelRef.current;
    const ownsFocus = panel?.contains(panel.ownerDocument.activeElement);
    closeFocusPolicy.current =
      ownsFocus && reason !== 'outside' && reason !== 'blur' ? 'restore' : 'preserve';
    current.changeOpen(false, reason);
  }, []);
  const closeContent = useCallback(() => close(), [close]);
  const floating = useFloatingSurface({
    open,
    portal,
    anchorRef: geometryRef,
    anchorPoint: point ?? undefined,
    positionRef: panelRef,
    boundaryRef,
    surfaceRef,
    regions: [rootRef, anchorRef, ...focusRegions],
    outsideRefs: point !== undefined ? [surfaceRef] : [externalAnchorRef ?? anchorRef, surfaceRef],
    placement,
    strategy,
    align: side,
    gap: gapPixels,
    viewportPadding,
    blockOutsideClick,
    onDismiss: close,
  });
  const { portalNode, style: floatingStyle, updatePosition, dismissProps } = floating;

  useEffect(() => {
    if (requestedOpen && blocked) {
      if (controlledOpen === undefined) setInternalOpen(false);
      onOpenChange?.(false, 'disabled');
    }
  }, [requestedOpen, blocked, controlledOpen, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    if (initialFocus) focusOnOpen.current = initialFocus;
    if (!focusOnOpen.current) return;
    const panel = panelRef.current;
    if (!panel) return;
    const owner = panel.ownerDocument.defaultView;
    if (!owner) return;
    if (initialFocus) panel.focus({ preventScroll: true });
    const focus = () => {
      const direction = focusOnOpen.current;
      if (!direction) return;
      if (!initialFocus && !anchorRef.current?.contains(panel.ownerDocument.activeElement)) {
        focusOnOpen.current = null;
        observer.disconnect();
        return;
      }
      const items = dropdownKeyboard.items(panel);
      const next = direction === 'first' ? items[0] : items.at(-1);
      if (!next) return;
      focusOnOpen.current = null;
      observer.disconnect();
      next.focus({ preventScroll: true });
    };
    // Collapse may mount its children or remove hidden after the opening commit.
    const observer = new owner.MutationObserver(focus);
    observer.observe(panel, { childList: true, subtree: true, attributes: true });
    const frame = owner.requestAnimationFrame(focus);
    return () => {
      owner.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [open, portalNode, initialFocus]);

  useLayoutEffect(() => {
    // A closed popup neither consumes new coordinates nor needs resize observers.
    // Recompute synchronously on open, before the first visible frame.
    if (!open) return;
    const owner = (rootRef.current ?? geometryRef.current)?.ownerDocument.defaultView;
    if (!owner) return;
    const sync = () =>
      setGapPixels(
        dropdownLayout.sync(
          {
            root: rootRef.current,
            anchor: geometryRef.current,
            panel: portal ? null : panelRef.current,
            probe: probeRef.current,
            scope: scopeRef.current ?? (external ? surfaceRef.current : null),
          },
          offset,
          inheritVariables,
        ),
      );
    sync();
    const observer = owner.ResizeObserver ? new owner.ResizeObserver(sync) : null;
    if (rootRef.current) observer?.observe(rootRef.current);
    if (geometryRef.current) observer?.observe(geometryRef.current);
    owner.addEventListener('resize', sync);
    return () => {
      observer?.disconnect();
      owner.removeEventListener('resize', sync);
    };
  }, [
    open,
    rootNode,
    portal,
    portalNode,
    offset,
    matchTriggerWidth,
    inheritVariables,
    className,
    style,
    geometryRef,
  ]);

  useLayoutEffect(() => {
    if (open) return;
    const target = returnFocus === false
      ? null
      : returnFocus?.current ?? (external ? geometryRef.current : anchorRef.current);
    const panel = panelRef.current;
    const ownerDocument = panel?.ownerDocument ?? target?.ownerDocument;
    const activeElement = ownerDocument?.activeElement;
    const removedFocusedChild =
      closeFocusPolicy.current === 'restore' && activeElement === ownerDocument?.body;
    if (
      closeFocusPolicy.current !== 'preserve' &&
      activeElement &&
      (panel?.contains(activeElement) || removedFocusedChild)
    ) {
      focusVisible(target);
    }
    closeFocusPolicy.current = null;
  }, [open, returnFocus, external, geometryRef]);

  useLayoutEffect(() => {
    if (!open || returnFocus === false) return;
    const panel = panelRef.current;
    const target = returnFocus?.current ?? (external ? geometryRef.current : anchorRef.current);
    return () => {
      if (closeFocusPolicy.current !== 'preserve' && panel?.contains(panel.ownerDocument.activeElement)) {
        focusVisible(target);
      }
    };
  }, [open, returnFocus, external, geometryRef, portalNode]);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (closeOn?.blur === false) return;
    const next = event.relatedTarget;
    const owner = event.currentTarget.ownerDocument.defaultView;
    if (!owner) return;
    if (!(next instanceof owner.Node) && !external) {
      focusOnOpen.current = null;
      return;
    }
    if (
      next instanceof owner.Element &&
      next
        .closest('[data-dropdown-ancestors]')
        ?.getAttribute('data-dropdown-ancestors')
        ?.split(' ')
        .includes(id)
    )
      return;
    // Focusing the owned positioning host is the first step of initialFocus.
    // Only leaving this popup cancels the pending move into its controls.
    focusOnOpen.current = null;
    floating.events.onBlur(event);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const command = dropdownKeyboard.command(event, {
      trigger: anchorRef.current,
      panel: panelRef.current,
      open,
      blocked: Boolean(blocked || !admission.isActive()),
      mode: keyboard,
    });
    if (!command) {
      if (closeOn?.escape !== false) floating.events.onKeyDown(event);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (command.action === 'focus') command.target.focus({ preventScroll: true });
    else if (command.action === 'open') {
      focusOnOpen.current = command.edge;
      changeOpen(true);
    }
  };
  const handlePanelClick = (event: MouseEvent<HTMLDivElement>) => {
    const owner = event.currentTarget.ownerDocument.defaultView;
    if (
      keyboard === 'menu' &&
      owner &&
      event.target instanceof owner.Element &&
      event.target.closest('a[href]')
    )
      close();
  };
  // Surface-only updates still gate interaction and visibility, but do not
  // rebuild retained content. A replaced renderer always receives current data.
  const content = useMemo(() => typeof children === 'function' ? children(closeContent) : children,
    [children, closeContent]);
  return {
    scope: {
      ids: ownIds,
      external,
      portal,
      target: portalNode,
      ref: scopeRef,
      className,
      style,
      state,
    },
    root: {
      props: {
        ...rootProps,
        ref: setRootRef,
        frontend: {
            ...frontend,
            collapse: collapse
                ? {
                    ...collapseSettings,
                    open: rootCollapse.open,
                    onOpenChange: rootCollapse.changeOpen,
                }
                : undefined,
        },
        style,
        ...stateProps(state),
        onKeyDown: composeEventHandlers(onKeyDown, handleKeyDown, { cancelable: true }),
        onBlur: composeEventHandlers(onBlur, handleBlur, { cancelable: true }),
      },
      probe: { ref: probeRef, style: { width: `calc(${Math.abs(offset)} * var(--rpx))` } },
    },
    trigger: {
      element: trigger,
      props: {
        onClick: composeDropdownTriggerClick(trigger?.props.onClick, disabled, () => {
          focusOnOpen.current = null;
          changeOpen(!open);
        }),
        'aria-expanded': open,
        'aria-controls': trigger?.props['aria-controls'] ?? id,
      },
    },
    panel: {
      probe: external ? { ref: probeRef, style: { width: `calc(${Math.abs(offset)} * var(--rpx))` } } : undefined,
      props: {
        ...(external ? rootProps : {}),
        ...(external ? stateProps(state) : {}),
        ...(panelProps.min_w !== undefined ? { min_w: panelProps.min_w } : {}),
        ...(panelProps.max_w !== undefined ? { max_w: panelProps.max_w } : {}),
        ref: setPanelRef,
        id,
        tabIndex: rootProps.tabIndex ?? (initialFocus ? -1 : undefined),
        'data-dropdown-ancestors': ownIds.join(' '),
        style: {
          '--dropdown-offset': `calc(${offset} * var(--rpx))`,
          '--dropdown-viewport-padding': `${viewportPadding}px`,
          ...(external ? style : null),
          ...(portal ? floatingStyle : null),
        } as CSSProperties,
        'data-strategy': portal ? floating.strategy : undefined,
        'data-side': side,
        'data-open': open || undefined,
        'data-match-width': matchTriggerWidth || undefined,
        'aria-hidden': !open,
        hidden: !surfaceActive,
        inert: !open,
        onClick: composeEventHandlers(
          external ? rootProps.onClick : undefined,
          handlePanelClick,
        ),
        onBlur: external
          ? composeEventHandlers(onBlur, handleBlur, { cancelable: true })
          : undefined,
        onKeyDown: external
          ? composeEventHandlers(onKeyDown, handleKeyDown, { cancelable: true })
          : undefined,
      },
      open,
      portal,
      className: external ? className : undefined,
      openAnimate,
      present: presence.present && surfaceActive,
      keepMounted,
      collapse: {
        ...panelCollapse,
        open,
        fade: panelCollapse?.fade ?? true,
        overflowVisibleWhenOpen: panelCollapse?.overflowVisibleWhenOpen,
        keepMounted,
        onTransition: (
          transition: Parameters<NonNullable<CollapseSettings['onTransition']>>[0],
        ) => {
          collapseTransition.current = transition;
          setCollapsePresent(true);
          void transition.finished.then(() => {
            if (collapseTransition.current !== transition) return;
            collapseTransition.current = null;
            setCollapsePresent(false);
          });
          updatePosition();
          panelCollapse?.onTransition?.(transition);
        },
      },
      surface: {
        ...panelProps,
        ref: setSurfaceRef,
        onPointerDownCapture: composeEventHandlers(panelProps.onPointerDownCapture, dismissProps.onPointerDownCapture),
        onMouseDownCapture: composeEventHandlers(
          panelProps.onMouseDownCapture,
          composeEventHandlers(
            dismissProps.onMouseDownCapture,
            preserveFocus ? keepFocus : undefined,
          ),
        ),
        frontend: {
            ...panelFrontend,
            collapse: undefined,
            motion: {
                ...panelFrontend?.motion,
                animate: panelAnimate,
                ...(openAnimate ? { open } : {}),
            },
        },
        hidden: openAnimate ? !presence.present : panelProps.hidden,
      },
    },
    children: content,
    backdrop: surfaceActive ? backdrop : undefined,
  };
}
