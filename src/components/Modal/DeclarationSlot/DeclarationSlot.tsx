'use client';

import { useCallback } from 'react';

import { Flex } from '../../Flex';
import styles from './DeclarationSlot.module.scss';

export function DeclarationSlot({
  id,
  attach,
  suspended = false,
}: {
  id: string;
  attach: (id: string, node: HTMLElement | null) => void;
  suspended?: boolean;
}) {
  const ref = useCallback((node: HTMLDivElement | null) => attach(id, node), [attach, id]);
  return (
    <Flex
        ref={ref}
        className={styles.DeclarationSlot}
        hidden={suspended}
        inert={suspended}
        aria-hidden={suspended || undefined}
    />
  );
}
