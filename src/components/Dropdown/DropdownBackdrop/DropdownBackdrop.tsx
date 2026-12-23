'use client';

import { classes as cx } from '#core';
import { useOpenPresence } from '../../../hooks/useOpenPresence';
import { FlexSurface } from '../../Flex/FlexSurface';
import { DROPDOWN_DEFAULTS } from '../Dropdown.config';
import type { BackdropOptions as DropdownBackdropOptions } from '../Dropdown.types';
import styles from './DropdownBackdrop.module.scss';

/** Decorative outside-dismiss target in the same layer as its dropdown panel. */
export function DropdownBackdrop({
  open,
  frontend,
  className,
  style,
  ...props
}: DropdownBackdropOptions & { open: boolean }) {
  const presence = useOpenPresence(open);
  const animate = frontend?.motion?.animate ?? DROPDOWN_DEFAULTS.backdrop;
  if (!presence.present) return null;
  return (
    <FlexSurface
        display={['block', 'block', 'block']}
        {...props}
        ref={presence.ref}
        className={cx(styles.DropdownBackdrop, className)}
        style={style}
        frontend={{
            ...frontend,
            motion: {
                ...frontend?.motion,
                open,
                animate,
            },
        }}
        data-open={open || undefined}
        aria-hidden="true"
        inert={!open}
    />
  );
}
