import type { Effects } from './SurfaceMotion.types';
import styles from './SurfaceMotion.module.scss';

export function MotionLayers({ effects }: { effects: Effects }) {
  if (!effects.glow) return null;

  return (
    <>
      <span
          aria-hidden="true"
          data-reveal-skip=""
          className={styles.Glow}
      />
      <span
          aria-hidden="true"
          data-reveal-skip=""
          className={styles.GlowSurface}
      />
    </>
  );
}
