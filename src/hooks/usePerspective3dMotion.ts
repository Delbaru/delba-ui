'use client';

import '../core/Motion/Perspective.module.scss';

import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type React from 'react';

import { query } from '../core/base/breakpoints';
import { clamp } from '../core/utils';
import { observeAnimationVisibility } from '../core/base/animation-visibility';
import { isPerspective3dSettled, perspectiveFrameEase, type Perspective3dValues as MotionValues } from './perspective3d';
import { type MotionTarget, type Perspective3dInput, INITIAL_VALUES, normalizePerspective3dConfig, applyMotionValues, clearMotionStyles } from './PerspectiveStyle';
export type { Perspective3dConfig, Perspective3dInput } from './PerspectiveStyle';

export function usePerspective3dMotion(perspective3d: Perspective3dInput | undefined) {
  const config = useMemo(() => normalizePerspective3dConfig(perspective3d), [perspective3d]);
  const configRef = useRef(config);
  const nodeRef = useRef<MotionTarget | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const currentRef = useRef<MotionValues>({ ...INITIAL_VALUES });
  const targetRef = useRef<MotionValues>({ ...INITIAL_VALUES });
  const smoothedTargetRef = useRef<MotionValues>({ ...INITIAL_VALUES });
  const isVisibleRef = useRef(true);
  const isMobileRef = useRef(false);
  const stopObservingRef = useRef<(() => void) | null>(null);
  const observedRef = useRef<MotionTarget | null>(null);
  const pointerRectRef = useRef<DOMRect | null>(null);
  const pointerResizeRef = useRef<ResizeObserver | null>(null);
  const syncScopeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Хук зовёт почти каждый примитив: подписки — только у включённого моушена, иначе страница
  // держала по MediaQueryList на каждый Flex и Text (2400 на главной сайта фонда).
  const enabled = config !== null;

  // Наклон не меняет исходную геометрию наведения. Чтение уже наклонённого rect на
  // каждом mousemove давало обратную связь и принудительный style/layout посреди ввода.
  const followsElement = config?.follow === 'element';
  useEffect(() => {
    if (!followsElement || typeof window === 'undefined') return undefined;
    const invalidate = () => {
      pointerRectRef.current = null;
    };
    pointerResizeRef.current =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(invalidate);
    if (nodeRef.current) pointerResizeRef.current?.observe(nodeRef.current);
    window.addEventListener('scroll', invalidate, { passive: true, capture: true });
    window.addEventListener('resize', invalidate);
    return () => {
      pointerResizeRef.current?.disconnect();
      pointerResizeRef.current = null;
      window.removeEventListener('scroll', invalidate, true);
      window.removeEventListener('resize', invalidate);
      invalidate();
    };
  }, [followsElement]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(query.reducedMotion);
    const updatePreference = () => {
      reducedMotionRef.current = mediaQuery.matches;
      if (mediaQuery.matches) {
        activeRef.current = false;
        currentRef.current = { ...INITIAL_VALUES };
        targetRef.current = { ...INITIAL_VALUES };
        smoothedTargetRef.current = { ...INITIAL_VALUES };
        lastFrameRef.current = null;
        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }
        if (nodeRef.current) applyMotionValues(nodeRef.current, INITIAL_VALUES);
      }
    };

    updatePreference();
    mediaQuery.addEventListener?.('change', updatePreference);

    return () => {
      mediaQuery.removeEventListener?.('change', updatePreference);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mq = window.matchMedia('(pointer: coarse)');
    isMobileRef.current = mq.matches;
    const handler = () => {
      isMobileRef.current = mq.matches;
    };
    mq.addEventListener?.('change', handler);

    return () => {
      mq.removeEventListener?.('change', handler);
    };
  }, [enabled]);

  useEffect(() => {
    if (config) return undefined;

    activeRef.current = false;
    targetRef.current = { ...INITIAL_VALUES };
    smoothedTargetRef.current = { ...INITIAL_VALUES };
    currentRef.current = { ...INITIAL_VALUES };

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    clearMotionStyles(nodeRef.current);
    return undefined;
  }, [config]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }

      stopObservingRef.current?.();
      stopObservingRef.current = null;
      clearMotionStyles(nodeRef.current);
    };
  }, []);

  // Окно слушает только `follow: 'viewport'`: карточку с `'element'` ведут её собственные обработчики
  // (motionHandlers), а слушатель окна на каждую карточку звал getBoundingClientRect на каждое движение.
  const followsViewport = config?.follow === 'viewport';

  useEffect(() => {
    if (!followsViewport || typeof window === 'undefined') return undefined;

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotionRef.current || isMobileRef.current || !isVisibleRef.current) return;

      const node = nodeRef.current;
      const nextConfig = configRef.current;
      if (!node || !node.isConnected || !nextConfig) return;

      activeRef.current = true;
      updateTargetFromPointer(node, event.clientX, event.clientY, 'viewport');
      scheduleAnimation();
    };

    const resetMotion = () => {
      activeRef.current = false;
      targetRef.current = { ...INITIAL_VALUES };
      scheduleAnimation();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', resetMotion);
    window.addEventListener('blur', resetMotion);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', resetMotion);
      window.removeEventListener('blur', resetMotion);
    };
  }, [followsViewport]);

  // Стабильна по идентичности (deps: []) — работает только через ref'ы. От этого зависит
  // стабильность setMotionNode, см. комментарий там.
  const scheduleAnimation = useCallback(() => {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame((timestamp) => {
      frameRef.current = null;

      const node = nodeRef.current;
      const nextConfig = configRef.current;
      if (!node || !nextConfig) return;

      if (!isVisibleRef.current) {
        lastFrameRef.current = null;
        return;
      }

      // Настройки относятся к 60 Hz: одинаковое торможение и на 144 Hz, и после пропуска кадра.
      const elapsed =
        lastFrameRef.current === null
          ? 1
          : Math.min((timestamp - lastFrameRef.current) / (1000 / 60), 3);
      lastFrameRef.current = timestamp;
      const frameEase = (value: number) => perspectiveFrameEase(value, elapsed);
      const targetEase = frameEase(Math.min(nextConfig.ease * 3.5, 0.25));
      const smoothed = smoothedTargetRef.current;
      const raw = targetRef.current;
      smoothedTargetRef.current = {
        rotateX: smoothed.rotateX + (raw.rotateX - smoothed.rotateX) * targetEase,
        rotateY: smoothed.rotateY + (raw.rotateY - smoothed.rotateY) * targetEase,
        translateX: smoothed.translateX + (raw.translateX - smoothed.translateX) * targetEase,
        translateY: smoothed.translateY + (raw.translateY - smoothed.translateY) * targetEase,
        scale: smoothed.scale + (raw.scale - smoothed.scale) * targetEase,
        translateZ: smoothed.translateZ + (raw.translateZ - smoothed.translateZ) * targetEase,
      };

      const ease = frameEase(activeRef.current ? nextConfig.ease : nextConfig.restEase);
      const st = smoothedTargetRef.current;
      const nextValues: MotionValues = {
        rotateX: currentRef.current.rotateX + (st.rotateX - currentRef.current.rotateX) * ease,
        rotateY: currentRef.current.rotateY + (st.rotateY - currentRef.current.rotateY) * ease,
        translateX:
          currentRef.current.translateX + (st.translateX - currentRef.current.translateX) * ease,
        translateY:
          currentRef.current.translateY + (st.translateY - currentRef.current.translateY) * ease,
        scale: currentRef.current.scale + (st.scale - currentRef.current.scale) * ease,
        translateZ:
          currentRef.current.translateZ + (st.translateZ - currentRef.current.translateZ) * ease,
      };

      currentRef.current = nextValues;
      applyMotionValues(node, nextValues);

      const isSettled = isPerspective3dSettled(nextValues, raw, st);

      if (!isSettled) {
        scheduleAnimation();
      } else {
        lastFrameRef.current = null;
      }
    });
  }, []);

  const updateTargetFromPointer = useCallback(
    (node: MotionTarget, clientX: number, clientY: number, follow: 'element' | 'viewport') => {
      const nextConfig = configRef.current;
      if (!nextConfig) return;

      let ratioX = 0;
      let ratioY = 0;

      if (follow === 'viewport') {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        if (!viewportWidth || !viewportHeight) return;

        ratioX = (clientX / viewportWidth) * 2 - 1;
        ratioY = (clientY / viewportHeight) * 2 - 1;
      } else {
        const surface = nextConfig.scope ? (node.closest(nextConfig.scope) ?? node) : node;
        const rect = pointerRectRef.current ?? surface.getBoundingClientRect();
        pointerRectRef.current = rect;
        if (!rect.width || !rect.height) return;

        ratioX = ((clientX - rect.left) / rect.width) * 2 - 1;
        ratioY = ((clientY - rect.top) / rect.height) * 2 - 1;
      }

      targetRef.current = {
        rotateX: clamp(-ratioY, -1, 1) * nextConfig.maxRotateX,
        rotateY: clamp(ratioX, -1, 1) * nextConfig.maxRotateY,
        translateX: clamp(ratioX, -1, 1) * nextConfig.maxTranslateX,
        translateY: clamp(ratioY, -1, 1) * nextConfig.maxTranslateY,
        scale: nextConfig.scale,
        translateZ: nextConfig.translateZ,
      };
    },
    [],
  );

  const scope = config?.follow === 'element' ? config.scope : undefined;
  const bindScope = useCallback(() => {
    const node = nodeRef.current;
    const surface = scope && node?.closest<HTMLElement>(scope);
    if (!node || !surface) return;
    const move = (event: PointerEvent) => {
      if (
        event.pointerType !== 'mouse' ||
        reducedMotionRef.current ||
        isMobileRef.current
      )
        return;
      activeRef.current = true;
      updateTargetFromPointer(node, event.clientX, event.clientY, 'element');
      scheduleAnimation();
    };
    const reset = () => {
      activeRef.current = false;
      pointerRectRef.current = null;
      targetRef.current = { ...INITIAL_VALUES };
      scheduleAnimation();
    };
    const focus = () => {
      if (reducedMotionRef.current || isMobileRef.current) return;
      const rect = surface.getBoundingClientRect();
      activeRef.current = true;
      updateTargetFromPointer(
        node,
        rect.left + rect.width * 0.65,
        rect.top + rect.height * 0.35,
        'element',
      );
      scheduleAnimation();
    };
    const blur = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !surface.contains(event.relatedTarget)) reset();
    };
    const invalidate = () => {
      pointerRectRef.current = null;
    };
    const resize = new ResizeObserver(invalidate);
    resize.observe(surface);
    surface.addEventListener('pointermove', move, { passive: true });
    surface.addEventListener('pointerleave', reset);
    surface.addEventListener('focusin', focus);
    surface.addEventListener('focusout', blur);
    window.addEventListener('blur', reset);
    return () => {
      resize.disconnect();
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerleave', reset);
      surface.removeEventListener('focusin', focus);
      surface.removeEventListener('focusout', blur);
      window.removeEventListener('blur', reset);
      activeRef.current = false;
      pointerRectRef.current = null;
      targetRef.current = { ...INITIAL_VALUES };
      smoothedTargetRef.current = { ...INITIAL_VALUES };
      currentRef.current = { ...INITIAL_VALUES };
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      lastFrameRef.current = null;
      if (node.isConnected) applyMotionValues(node, INITIAL_VALUES);
    };
  }, [scope, scheduleAnimation, updateTargetFromPointer]);

  useEffect(() => {
    if (!scope) return;
    let detach: (() => void) | undefined;
    const sync = () => {
      detach?.();
      detach = bindScope();
    };
    syncScopeRef.current = sync;
    sync();
    return () => {
      syncScopeRef.current = null;
      detach?.();
    };
  }, [scope, bindScope]);

  const motionHandlers =
    config && config.follow === 'element' && !config.scope
      ? {
          onMouseEnter: (event: React.MouseEvent<MotionTarget>) => {
            if (reducedMotionRef.current || isMobileRef.current) return;

            nodeRef.current = event.currentTarget;
            pointerRectRef.current = null;
            activeRef.current = true;
            updateTargetFromPointer(event.currentTarget, event.clientX, event.clientY, 'element');
            scheduleAnimation();
          },
          onMouseMove: (event: React.MouseEvent<MotionTarget>) => {
            if (reducedMotionRef.current || isMobileRef.current) return;

            nodeRef.current = event.currentTarget;
            updateTargetFromPointer(event.currentTarget, event.clientX, event.clientY, 'element');
            scheduleAnimation();
          },
          onMouseLeave: (event: React.MouseEvent<MotionTarget>) => {
            if (reducedMotionRef.current) return;

            nodeRef.current = event.currentTarget;
            activeRef.current = false;
            pointerRectRef.current = null;
            targetRef.current = { ...INITIAL_VALUES };
            scheduleAnimation();
          },
        }
      : undefined;

  const motionStyle = config
    ? ({
        '--perspective3d': config.perspective,
        '--perspective3d-rotate-x': '0deg',
        '--perspective3d-rotate-y': '0deg',
        '--perspective3d-translate-x': '0px',
        '--perspective3d-translate-y': '0px',
        '--perspective3d-scale': '1',
        '--perspective3d-translate-z': '0px',
        '--perspective3d-transform':
          'perspective(var(--perspective3d)) translate3d(var(--perspective3d-translate-x), var(--perspective3d-translate-y), var(--perspective3d-translate-z)) rotateX(var(--perspective3d-rotate-x)) rotateY(var(--perspective3d-rotate-y)) scale(var(--perspective3d-scale))',
      } as CSSProperties)
    : undefined;

  /**
   * Наблюдатель нужен ТОЛЬКО включённому моушену: `useSurfaceMotion` зовёт почти каждый примитив
   * ДС, и без этой проверки страница без единого 3D-узла держала наблюдатель на КАЖДЫЙ узел.
   * Идемпотентна — повторный вызов с той же парой «узел + состояние конфига» ничего не пересоздаёт.
   */
  const syncObserver = useCallback(() => {
    const node = nodeRef.current;
    const wanted = node && configRef.current ? node : null;
    if (observedRef.current === wanted) return;

    stopObservingRef.current?.();
    stopObservingRef.current = null;

    observedRef.current = wanted;
    if (!wanted) return;

    stopObservingRef.current = observeAnimationVisibility(wanted, (isVisible) => {
      isVisibleRef.current = isVisible;
      if (isVisible) scheduleAnimation();
    });
  }, [scheduleAnimation]);

  /**
   * ВАЖНО: идентичность обязана быть стабильной. Это ref-колбэк узла, и React на смену
   * идентичности отцепляет ref (зовёт с null) и цепляет заново — то есть на КАЖДЫЙ ре-рендер
   * потребителя обнулял бы накопленный наклон. Внутри — только ref'ы и стабильная `syncObserver`.
   */
  const setMotionNode = useCallback(
    (node: MotionTarget | null) => {
      if (nodeRef.current !== node) {
        pointerRectRef.current = null;
        pointerResizeRef.current?.disconnect();
        if (node) pointerResizeRef.current?.observe(node);
      }
      nodeRef.current = node;
      syncScopeRef.current?.();
      syncObserver();

      if (!node) {
        activeRef.current = false;
        targetRef.current = { ...INITIAL_VALUES };
        smoothedTargetRef.current = { ...INITIAL_VALUES };
        currentRef.current = { ...INITIAL_VALUES };
        isVisibleRef.current = false;
      }
    },
    [syncObserver],
  );

  // Моушен могли включить пропом уже после монтирования — тогда наблюдатель заводится здесь.
  useEffect(() => {
    syncObserver();
  }, [config, syncObserver]);

  return {
    isEnabled: Boolean(config),
    motionHandlers,
    motionStyle,
    transformValue: config ? 'var(--perspective3d-transform)' : undefined,
    setMotionNode,
  };
}
