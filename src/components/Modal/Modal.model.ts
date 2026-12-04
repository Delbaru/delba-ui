'use client';

import { useRef, useEffect, useCallback, useState, useId, useLayoutEffect, useContext } from 'react';
import { compose as composeEventHandlers, query as MEDIA_QUERY, type WithRef } from '#core';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useInteractionActivity } from '../../core/InteractionScope';
import { useModalRegistry } from './ModalProvider';
import { ModalRuntimeContext } from './ModalProvider/ModalProvider.model';
import type { Props, TriggerProps as ModalTriggerProps } from './Modal.types';
import { useSurfaceVisible } from '../../core/Surface';

export function useDeclarativeModal({
  ref,
  trigger,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  suspended: ownSuspended = false,
  inheritSuspension = true,
  ...props
}: WithRef<Props, HTMLDivElement>) {
  const registry = useModalRegistry();
  const parentRuntime = useContext(ModalRuntimeContext);
  const surfaceVisible = useSurfaceVisible();
  const suspended = ownSuspended || (inheritSuspension && (!surfaceVisible || Boolean(parentRuntime?.suspended)));
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const requestedOpen = controlledOpen ?? internalOpen;
  const breakpointMatches = useMediaQuery(
    props.closeOn?.breakpoint ? MEDIA_QUERY[props.closeOn.breakpoint] : 'not all',
  );
  const open = requestedOpen && !breakpointMatches;
  useInteractionActivity(open && !suspended);
  const changeOpenRef = useRef<(next: boolean) => void>(() => {});
  changeOpenRef.current = (next) => {
    if (requestedOpen === next) return;
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const close = useCallback(() => changeOpenRef.current(false), []);

  useLayoutEffect(() => {
    registry.sync(id, open, close, suspended);
  });
  useLayoutEffect(() => () => registry.remove(id), [registry, id]);
  useEffect(() => {
    if (breakpointMatches) changeOpenRef.current(false);
  }, [breakpointMatches]);

  const disabled =
    trigger?.props.disabled ||
    trigger?.props['aria-disabled'] === true ||
    trigger?.props['aria-disabled'] === 'true';
  const triggerProps: ModalTriggerProps = {
    onClick: composeEventHandlers(
      trigger?.props.onClick,
      () => {
        if (!disabled && !breakpointMatches && !suspended) changeOpenRef.current(true);
      },
      { cancelable: true },
    ),
    'aria-haspopup': 'dialog',
    'aria-expanded': open && !suspended,
    'aria-controls': open && !suspended ? id : undefined,
  };

  return { id, trigger, triggerProps, surface: { ...props, id, ref } };
}
