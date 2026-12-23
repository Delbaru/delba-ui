'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { classes as cx, useMergedRefs, type WithRef } from '#core';
import { useVideoPlayer } from './useVideoPlayer';
import type { Props, Controller as VideoPlayerController, ControlKey as VideoPlayerControlKey } from './VideoPlayer.types';
import { DEFAULT_CONTROLS, DEFAULT_RATES, VIDEO_PLAYER_LAYOUT, nextRate, resolveSrc } from './VideoPlayer.config';
import styles from './VideoPlayer.module.scss';
import { usePlayerTimeline, usePlayerVolume, usePlayerInteraction } from './PlayerControls.model';

/** Native playback is owned by the controller; this model connects it to the skin. */
export function useVideoPlayerView({
        frontend,
        ref,
        controller,
        apiRef,
        src,
        poster,
        object_fit,
        preview,
        controls,
        autoPlay,
        label,
        label_icon,
        rates = DEFAULT_RATES,
        interactive = true,
        className,
        style,
        w,
        min_w,
        max_w,
        h,
        min_h,
        max_h,
        ratio,
        grow,
        r,
        tlr,
        trr,
        brr,
        blr
    }: WithRef<Props, HTMLDivElement>) {
    const internal = useVideoPlayer(autoPlay ? { autoPlay } : undefined);
    const player = controller ?? internal;
    const state = useSyncExternalStore(player.subscribe, player.getSnapshot, player.getSnapshot);
    const root = useRef<HTMLDivElement | null>(null);
    const rootRef = useMergedRefs(root, ref);
    const [media, setMedia] = useState<HTMLVideoElement | null>(null);
    const timeline = usePlayerTimeline(player, root);
    const volume = usePlayerVolume(player, state.muted ? 0 : state.volume, root);
    const interaction = usePlayerInteraction(player, root, state.playing, timeline.dragging, volume.dragging);
    const visibleControls = useMemo(() => new Set(controls ?? DEFAULT_CONTROLS), [controls]);
    const resolvedSrc = resolveSrc(src);
    const previewSource = useMemo(() => preview ?? (resolvedSrc ? { src: resolvedSrc, from: 0, to: Number.POSITIVE_INFINITY } : undefined), [preview, resolvedSrc]);

    useEffect(() => {
        if (!media) return;
        player._attach(media, root.current);
        return () => player._detach();
    }, [player, media]);

    useEffect(() => {
        if (!apiRef) return;
        const assign = (value: VideoPlayerController | null) => {
            if (typeof apiRef === 'function') apiRef(value);
            else apiRef.current = value;
        };
        assign(player);
        return () => assign(null);
    }, [apiRef, player]);

    return {
        state, label, label_icon, interactive,
        root: {
            ref: rootRef,
            ...VIDEO_PLAYER_LAYOUT,
            r: r ?? VIDEO_PLAYER_LAYOUT.r, tlr, trr, brr, blr,
            w, min_w, max_w, h, min_h, max_h, ratio, grow,
            className: cx(styles.VideoPlayer, interactive && !interaction.visible && styles.hidden, className),
            style, frontend,
            onPointerMove: interactive ? interaction.reveal : undefined,
            onPointerEnter: interactive ? interaction.reveal : undefined,
            onPointerLeave: interactive ? interaction.leave : undefined,
        },
        media: { ref: setMedia, src, poster, object_fit, className: styles.media },
        clickLayer: { onClick: interaction.click, onDoubleClick: interaction.doubleClick },
        controls: {
            ...interaction.controls,
            visible: interaction.visible,
            show: (key: VideoPlayerControlKey) => visibleControls.has(key),
            togglePlay: () => player.toggle(),
            cycleRate: () => player.setRate(nextRate(rates, state.rate)),
            toggleMute: () => player.toggleMute(),
            toggleFullscreen: () => player.toggleFullscreen(),
        },
        timeline: { ...timeline, previewSource, durationSec: Math.floor(state.duration) },
        volume: { ...volume, muted: state.muted || state.volume === 0 },
    };
}
