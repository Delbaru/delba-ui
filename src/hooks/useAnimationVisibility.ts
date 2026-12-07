'use client';

import { useCallback, useEffect, useRef } from 'react';
import { observeAnimationVisibility } from '../core/base/animation-visibility';

type AnimationNode = HTMLElement | SVGElement;
const PROPERTY = '--idle-animation-state';

/** Stable DOM ref for continuous CSS animations. Use `animation-play-state: var(--idle-animation-state, running)`.
 * Pauses offscreen or in a hidden document without React updates; disabling restores the previous inline value. */
export function useAnimationVisibility(enabled = true) {
  const nodeRef = useRef<AnimationNode | null>(null);
  const enabledRef = useRef(enabled);
  const cleanupRef = useRef<(() => void) | null>(null);

  const observedRef = useRef<AnimationNode | null>(null);
  const disconnect = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    observedRef.current = null;
  }, []);

  const connect = useCallback(() => {
    const node = enabledRef.current ? nodeRef.current : null;
    if (observedRef.current === node) return;
    disconnect();
    if (!node) return;
    observedRef.current = node;

    const previous = node.style.getPropertyValue(PROPERTY);
    const stopObserving = observeAnimationVisibility(node, visible => node.style.setProperty(PROPERTY, visible ? 'running' : 'paused'));

    cleanupRef.current = () => {
      stopObserving();
      if (previous) node.style.setProperty(PROPERTY, previous);
      else node.style.removeProperty(PROPERTY);
    };
  }, [disconnect]);

  const setNode = useCallback((node: AnimationNode | null) => {
    if (nodeRef.current === node) return;
    nodeRef.current = node;
    connect();
  }, [connect]);

  useEffect(() => {
    enabledRef.current = enabled;
    connect();
    return disconnect;
  }, [enabled, connect, disconnect]);

  return setNode;
}
