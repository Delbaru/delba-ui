'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

type OpeningFrame = { view: Window; id: number; generation: number };

export function useOpeningFrames(enter: (id: string) => void) {
  const openingFramesRef = useRef(new Map<string, OpeningFrame>());
  const openingGenerationRef = useRef(0);

  const cancelOpening = useCallback((id: string) => {
    const opening = openingFramesRef.current.get(id);
    if (!opening) return;
    openingFramesRef.current.delete(id);
    opening.view.cancelAnimationFrame(opening.id);
  }, []);

  const scheduleOpening = useCallback((id: string) => {
    const view = typeof window === 'undefined' ? null : window;
    if (!view) return;
    cancelOpening(id);
    const generation = ++openingGenerationRef.current;

    const enterAfterPaint = () => {
      const current = openingFramesRef.current.get(id);
      if (current?.generation !== generation) return;

      openingFramesRef.current.set(id, {
        view,
        generation,
        id: view.requestAnimationFrame(() => {
          if (openingFramesRef.current.get(id)?.generation !== generation) return;
          openingFramesRef.current.delete(id);
          enter(id);
        }),
      });
    };

    openingFramesRef.current.set(id, {
      view,
      generation,
      id: view.requestAnimationFrame(enterAfterPaint),
    });
  }, [cancelOpening, enter]);

  useLayoutEffect(() => () => {
    for (const opening of openingFramesRef.current.values()) {
      opening.view.cancelAnimationFrame(opening.id);
    }
    openingFramesRef.current.clear();
  }, []);

  return { cancelOpening, scheduleOpening };
}
