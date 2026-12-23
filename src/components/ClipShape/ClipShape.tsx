'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { classes, query, useMergedRefs, type WithRef } from '#core';
import type { Props } from './ClipShape.types';
import { clipShapePath } from './geometry';
import styles from './ClipShape.module.scss';

const origin = { x: 0, y: 0 };
const rpxSample = 1000;

export function ClipShape({
    className,
    ref,
    children,
    moves,
    start = origin,
    movesBelow,
    startBelow,
    defaultRadius = 20,
    scaleWithRpx = false,
    background,
    backgroundSlot,
    stroke,
    strokeWidth,
    ...nativeProps
}: WithRef<Props, HTMLDivElement>) {
    const root = useRef<HTMLDivElement>(null);
    const sample = useRef<HTMLSpanElement>(null);
    const rootRef = useMergedRefs(root, ref);
    const clipId = useId();
    const [box, setBox] = useState({ width: 0, height: 0, scale: 1, compact: false });
    const responsive = Boolean(movesBelow);

    useEffect(() => {
        const element = root.current;
        const view = element?.ownerDocument.defaultView;
        if (!element || !view) return;

        const desktop = responsive ? view.matchMedia(query.desktop) : undefined;
        const measure = () => {
            const width = element.clientWidth;
            const height = element.clientHeight;
            const scale = sample.current
                ? (parseFloat(view.getComputedStyle(sample.current).width) || rpxSample) / rpxSample
                : 1;
            const compact = desktop?.matches === false;
            setBox(previous =>
                previous.width === width && previous.height === height && previous.scale === scale && previous.compact === compact
                    ? previous
                    : { width, height, scale, compact });
        };
        const observer = view.ResizeObserver ? new view.ResizeObserver(measure) : undefined;
        observer?.observe(element);
        if (sample.current) observer?.observe(sample.current);
        desktop?.addEventListener('change', measure);
        view.addEventListener('resize', measure);
        measure();

        return () => {
            observer?.disconnect();
            desktop?.removeEventListener('change', measure);
            view.removeEventListener('resize', measure);
        };
    }, [responsive, scaleWithRpx]);

    const path = box.width > 0 && box.height > 0
        ? clipShapePath(box.compact ? startBelow ?? start : start, box.compact ? movesBelow ?? moves : moves, defaultRadius, box, box.scale)
        : '';
    const clip = `url(#${clipId})`;

    return <div
        {...nativeProps}
        ref={rootRef}
        className={classes(styles.ClipShape, className)}
    >
        {scaleWithRpx && <span
            ref={sample}
            className={styles.sample}
            aria-hidden="true"
        />}
        {path && <svg
            className={styles.background}
            viewBox={`0 0 ${box.width} ${box.height}`}
            aria-hidden="true"
            focusable="false"
        >
            <defs>
                <clipPath id={clipId}>
                    <path d={path} />
                </clipPath>
            </defs>
            <path
                d={path}
                fill={background ?? 'transparent'}
            />
            {backgroundSlot != null && <foreignObject
                width="100%"
                height="100%"
                clipPath={clip}
            >
                <div className={styles.media}>{backgroundSlot}</div>
            </foreignObject>}
            {strokeWidth != null && strokeWidth > 0 && <path
                className={styles.stroke}
                d={path}
                clipPath={clip}
                fill="none"
                stroke={stroke ?? 'currentColor'}
                strokeWidth={2 * strokeWidth * box.scale}
            />}
        </svg>}
        {children}
    </div>;
}
