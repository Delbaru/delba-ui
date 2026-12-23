'use client';

import { useCallback, useState } from 'react';

export function useModalTargets() {
  const [targets, setTargets] = useState<ReadonlyMap<string, HTMLElement>>(new Map());
  const attach = useCallback((id: string, node: HTMLElement | null) => {
    setTargets((current) => {
      if ((current.get(id) ?? null) === node) return current;
      const next = new Map(current);
      if (node) next.set(id, node);
      else next.delete(id);
      return next;
    });
  }, []);

  return { targets, attach };
}
