'use client';

import type { WithRef } from '#core';
import { UI_MESSAGES } from '../../core/base/messages';
import { useVideo } from './Video.model';
import type { Props } from './Video.types';
import styles from './Video.module.scss';

export function Video(props: WithRef<Props, HTMLVideoElement>) {
  const { root, media, play } = useVideo(props);
  const label = UI_MESSAGES.video.open;

  return (
    <span {...root}>
      {play && (
        <button
            type="button"
            className={styles.VideoPlayButton}
            aria-label={label}
            onClick={play}
        >
          <span
              className={styles.VideoPlayButtonIcon}
              aria-hidden="true"
          >▶</span>
        </button>
      )}
      <video {...media} />
    </span>
  );
}

export default Video;
