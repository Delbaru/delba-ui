import type { ReactNode } from 'react';

export function groupWords(cells: readonly { node: ReactNode; space: boolean }[], className: string | undefined) {
  const groups: ReactNode[] = [];
  let word: ReactNode[] = [];
  let wordKey = 0;
  const flushWord = () => {
    if (word.length === 0) return;
    groups.push(<span
        key={`w${wordKey++}`}
        className={className}
    >{word}</span>);
    word = [];
  };
  cells.forEach((c) => {
    if (c.space) {
      flushWord();
      groups.push(c.node);
    } else word.push(c.node);
  });
  flushWord();
  return groups;
}
