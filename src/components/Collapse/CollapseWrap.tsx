'use client';

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import type React from 'react';
import { flushSync } from 'react-dom';

import styles from './CollapseWrap.module.scss';

import { classes as cx, resolveResponsive, useMergedRefs } from '#core';
import { useCollapseMotion, type CollapseHandle } from '../../hooks/useCollapseMotion';
import { useCollapseControls } from '../../hooks/useCollapseControls';
import type { CollapseWrapProps } from './CollapseWrap.types';
export type { CollapseWrapProps, CollapseSettings, CollapseOptions } from './CollapseWrap.types';

// `hidden="until-found"` React пишет как булев атрибут (`hidden=""`), поэтому значение ставит эффект.
// На сервере поддержку не узнать: первый HTML — с запасным `hidden` + `inert`, текст в нём всё равно есть.
const noSubscribe = () => () => {};
const supportsUntilFound = () => 'onbeforematch' in HTMLElement.prototype;

// Общая обёртка сворачивания для примитивов. Состояния покоя держит CSS (data-open), ход между
// ними ведёт useCollapseMotion. Flex и Text подключают одно поведение, не копируя анимацию.
export function CollapseWrap({
    open,
    defaultOpen,
    onOpenChange,
    ref,
    as = 'div',
    inline,
    className,
    axis = 'row',
    gap,
    gapSide = 'start',
    fade,
    animated,
    overflowVisibleWhenOpen,
    appear,
    clip,
    horizontalContent,
    keepMounted,
    onFound,
    onEnd,
    onTransition,
    handleRef,
    children,
}: CollapseWrapProps) {
    const state = useCollapseControls({ open, defaultOpen, onOpenChange });
    const motion = useCollapseMotion<HTMLElement>({
        open: state.open,
        axis,
        gapSide,
        appear,
        sizeOnInner: clip === true || axis === 'column',
        fade,
        animated,
        keepMounted,
        onEnd,
        onTransition: (transition) => {
            state.onTransition(transition);
            onTransition?.(transition);
        },
    });
    const { mounted, visualOpen, settled, wrapRef, innerRef } = motion;
    const setWrapNode = useCallback((node: HTMLElement | null) => { wrapRef.current = node; }, [wrapRef]);
    const setInnerNode = useCallback((node: HTMLElement | null) => { innerRef.current = node; }, [innerRef]);
    useLayoutEffect(() => {
        state.motion.current = motion;
        state.complete(motion);
    });
    const untilFound = useSyncExternalStore(noSubscribe, supportsUntilFound, () => false);
    const onFoundRef = useRef(onFound);
    const concealed = keepMounted === true &&
        !mounted;

    const controlsRef = useMergedRefs<CollapseHandle>(handleRef, ref);
    useImperativeHandle(controlsRef, () => state.controls, [state.controls]);

    useEffect(() => {
        onFoundRef.current = onFound;
    });

    useEffect(() => {
        const node = wrapRef.current;
        if (
            !node ||
            !keepMounted ||
            !untilFound
        ) return;
        if (concealed) node.setAttribute('hidden', 'until-found');
        else node.removeAttribute('hidden');
    }, [wrapRef, keepMounted, untilFound, concealed]);

    useEffect(() => {
        const node = wrapRef.current;
        if (
            !node ||
            !keepMounted
        ) return undefined;
        const onBeforeMatch = () => {
            node.setAttribute('data-instant', '');
            // Браузер прокручивает сразу после события: принять состояние и обновить DOM должен React.
            flushSync(() => {
                void state.controls.show();
                onFoundRef.current?.();
            });
            if (!state.controls.open) {
                node.removeAttribute('data-instant');
                // beforematch не отменяем: браузер снимет hidden после обработчика даже при отказе владельца.
                queueMicrotask(() => {
                    if (
                        wrapRef.current === node &&
                        !state.controls.open
                    ) node.setAttribute('hidden', untilFound ? 'until-found' : '');
                });
            }
        };
        node.addEventListener('beforematch', onBeforeMatch);
        return () => node.removeEventListener('beforematch', onBeforeMatch);
    }, [wrapRef, keepMounted, state.controls, untilFound]);

    useEffect(() => {
        const node = wrapRef.current;
        if (
            !node ||
            !visualOpen ||
            !node.hasAttribute('data-instant')
        ) return;
        node.removeAttribute('data-instant');
    }, [wrapRef, visualOpen]);

    if (
        !mounted &&
        !keepMounted
    ) return null;

    // Зазор движок меряет у CSS; для разных брейкпоинтов JS не дублирует измерение.
    const collapseStyle: Record<string, string> = {};
    if (gap != null) {
        const [gapD, gapM, gapT] = resolveResponsive(gap);
        if (gapD != null) collapseStyle['--collapse-gap-d'] = `calc(${gapD} * var(--rpx))`;
        if (gapM != null) collapseStyle['--collapse-gap-m'] = `calc(${gapM} * var(--rpx))`;
        if (gapT != null) collapseStyle['--collapse-gap-t'] = `calc(${gapT} * var(--rpx))`;
    }

    const searchable = concealed && untilFound;
    const Tag: React.ElementType = as;

    return (
        <Tag
            ref={setWrapNode}
            className={cx(styles.CollapseWrap, inline && styles.Inline, fade && styles.Fade, className)}
            data-ui-collapse=""
            data-axis={axis}
            data-gap-side={gapSide}
            data-open={visualOpen || undefined}
            data-settled={settled || undefined}
            hidden={(concealed && !untilFound) || undefined}
            inert={!visualOpen && !searchable}
            style={collapseStyle as CSSProperties}
        >
            <Tag
                ref={setInnerNode}
                className={cx(
                    styles.Inner,
                    horizontalContent && styles.HorizontalContent,
                    clip && styles.Clip,
                    overflowVisibleWhenOpen && settled && styles.Visible,
                )}
            >
                {children}
            </Tag>
        </Tag>
    );
}
