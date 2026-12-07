'use client';

import { classes as cx, type WithRef } from '#core';
import { Flex } from '../Flex';
import { Icon } from '../Icon/Icon';
import { Text } from '../Text';
import { Video } from '../Video';
import { VideoPlayerControls } from './VideoPlayerControls';
import { useVideoPlayerView } from './VideoPlayer.model';
import type { Props } from './VideoPlayer.types';
import styles from './VideoPlayer.module.scss';

export function VideoPlayer(props: WithRef<Props, HTMLDivElement>) {
    const view = useVideoPlayerView(props);

    return (
        <Flex {...view.root}>
            <Video {...view.media} />

            {view.interactive && (
                <div
                    className={styles.clickLayer}
                    aria-hidden="true"
                    {...view.clickLayer}
                />
            )}

            {view.label && (
                <div className={cx(styles.overlay, styles.labelBar)}>
                    {view.label_icon && (
                        <Icon
                            src={view.label_icon}
                            w={[24, 24, 24]}
                            h={[24, 24, 24]}
                            fill="var(--white-100)"
                            stroke="var(--white-100)"
                        />
                    )}
                    <Text
                        font={['body', null, null]}
                        color="var(--white-100)"
                        white_space={['nowrap', null, null]}
                        min_w={[0, 0, 0]}
                        ellipsis
                    >
                        {view.label}
                    </Text>
                </div>
            )}

            {view.interactive && (
                <VideoPlayerControls
                    className={styles.overlay}
                    state={view.state}
                    controls={view.controls}
                    timeline={view.timeline}
                    volume={view.volume}
                />
            )}
        </Flex>
    );
}

export default VideoPlayer;
