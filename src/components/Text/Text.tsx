'use client';
'use no memo';

import { useMergedRefs, type WithRef } from '#core';
import { useRef } from 'react';
import { ElementFrame } from '#core/Element';
import { MotionLayers } from '#core/Motion';
import { CounterValue } from './animations/counter/Counter';
import { bindTextContent } from './nonBreaking';
import { useText } from './Text.model';
import type { Props } from './Text.types';

export type { Props } from './Text.types';

export function Text(props: WithRef<Props, HTMLElement>) {
  const {
    host: Host, root, collapse, popup, effects, visible,
    content, nativeText, timelineCounter, Inner, animationOptions,
  } = useText(props);
  const originRef = useRef<HTMLElement | null>(null);
  const hostRef = useMergedRefs(root.ref, originRef);
  if (!visible && !collapse) return null;

  return (
    <ElementFrame
        collapse={collapse}
        popup={visible ? popup : undefined}
    >
      {visible && (nativeText !== undefined ? (
        <Host
            {...root}
            ref={hostRef}
        >{nativeText}</Host>
      ) : (
        <Host
            {...root}
            ref={hostRef}
        >
          {effects.glow && <MotionLayers effects={effects} />}
          {timelineCounter ? (
            <CounterValue
                {...timelineCounter}
                currentText={timelineCounter.finalText}
            />
          ) : Inner ? (
            <Inner
                content={content}
                options={animationOptions}
                originRef={originRef}
            />
          ) : bindTextContent(content)}
        </Host>
      ))}
    </ElementFrame>
  );
}
