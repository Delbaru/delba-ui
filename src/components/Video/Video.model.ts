'use client';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useEffect, useRef, useState, type MouseEvent, type Ref, type SyntheticEvent } from 'react';
import {
    boxLayout,
    createLayoutClasses,
    classes as cx,
    query as MEDIA_QUERY,
    stateProps,
    splitBoxLayout,
    splitRootDomProps,
    useMergedRefs,
    type WithRef,
} from '#core';
import { useElement } from '#core/Element';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { VIDEO_DEFAULTS } from './Video.config';
import type { Props, SrcTuple as VideoSrcTuple } from './Video.types';
import styles from './Video.module.scss';

type Source = NonNullable<Props['src']>;
type Viewport = { mounted: boolean; mobile: boolean; belowDesktop: boolean };
const classes = createLayoutClasses();

/** Tuple sources wait for hydration; scalar sources remain available during SSR. */
export function videoSource(source: Source | undefined, viewport: Viewport): string | undefined {
    const address = (value: VideoSrcTuple[number] | undefined) =>
        typeof value === 'string' ? value : value?.src;
    if (!Array.isArray(source)) return address(source);
    if (!viewport.mounted) return undefined;
    const [desktop, mobile, tablet] = source;
    if (viewport.mobile && mobile !== null) return address(mobile);
    if (viewport.belowDesktop && tablet !== null) return address(tablet);
    return address(desktop);
}

/** Responsive source and the optional play overlay follow the real media element. */
function useVideoMedia({
    ref,
    src,
    poster,
    autoPlay,
    onPlay,
    onPause,
    onEnded,
}: Pick<Props, 'src' | 'poster' | 'autoPlay' | 'onPlay' | 'onPause' | 'onEnded'> & {
    ref?: Ref<HTMLVideoElement>;
}) {
    const node = useRef<HTMLVideoElement | null>(null);
    const mobile = useMediaQuery(MEDIA_QUERY.mobile);
    const belowDesktop = useMediaQuery(MEDIA_QUERY.below);
    const [mounted, setMounted] = useState(false);
    const [playing, setPlaying] = useState(autoPlay);
    useEffect(() => setMounted(true), []);

    const viewport = { mounted, mobile, belowDesktop };
    const source = { src: videoSource(src, viewport), poster: videoSource(poster, viewport) };
    const mergedRef = useMergedRefs(node, ref);
    useEffect(() => {
        setPlaying(
            node.current
                ? !node.current.paused && !node.current.ended
                : autoPlay && Boolean(source.src),
        );
    }, [autoPlay, source.src]);

    return {
        ref: mergedRef,
        source,
        playback: {
            playing,
            start(event: MouseEvent<HTMLButtonElement>) {
                event.preventDefault();
                event.stopPropagation();
                if (source.src) node.current?.play().catch(() => null);
            },
        },
        events: {
            onPlay(event: SyntheticEvent<HTMLVideoElement>) {
                setPlaying(true);
                onPlay?.(event);
            },
            onPause(event: SyntheticEvent<HTMLVideoElement>) {
                setPlaying(false);
                onPause?.(event);
            },
            onEnded(event: SyntheticEvent<HTMLVideoElement>) {
                setPlaying(false);
                onEnded?.(event);
            },
        },
    };
}

export function useVideo(input: WithRef<Props, HTMLVideoElement>) {
    const props = usePresetProps(input);
    const { box, rest } = splitBoxLayout(props);
    const {
        frontend,
        ref,
        state,
        className,
        style,
        'data-point-events': dataPointEvents,
        src,
        poster,
        root_w,
        root_h,
        object_fit,
        object_position,
        link_state,
        onPlay,
        onPause,
        onEnded,
        show_play_button: showPlayButton = VIDEO_DEFAULTS.showPlayButton,
        controls = VIDEO_DEFAULTS.controls,
        autoPlay = VIDEO_DEFAULTS.autoPlay,
        muted = VIDEO_DEFAULTS.muted,
        playsInline = VIDEO_DEFAULTS.playsInline,
        ...native
    } = rest;
    const { perspective_3d, parallax, animate } = frontend?.motion ?? {};
    const { rootProps, elementProps } = splitRootDomProps(native);
    const media = useVideoMedia({ ref, src, poster, autoPlay, onPlay, onPause, onEnded });
    const element = useElement<HTMLSpanElement>({
        motion: {
            perspective_3d,
            parallax,
            animate: {
                appearance: animate?.appearance,
                hover:
                    animate?.hover && animate.hover.effect === 'transform'
                        ? animate.hover
                        : undefined,
            },
        },
        style,
        linkState: link_state,
    });

    return {
        root: {
            ...stateProps(state),
            ...rootProps,
            ...element.attributes,
            ...element.events,
            ref: element.ref,
            'data-point-events': dataPointEvents,
            className: cx(
                styles.Video,
                element.className,
                ...boxLayout(classes, { w: root_w, h: root_h, hide: box.hide }),
                className,
            ),
            style: element.style,
        },
        media: {
            ...elementProps,
            ...media.source,
            ...media.events,
            controls,
            autoPlay,
            muted,
            playsInline,
            ref: media.ref,
            className: cx(
                styles.VideoElement,
                ...classes.value('object_fit', object_fit ?? VIDEO_DEFAULTS.object_fit),
                ...classes.value('object_position', object_position ?? VIDEO_DEFAULTS.object_position),
            ),
        },
        play:
            showPlayButton && media.source.src && !media.playback.playing
                ? media.playback.start
                : undefined,
    };
}
