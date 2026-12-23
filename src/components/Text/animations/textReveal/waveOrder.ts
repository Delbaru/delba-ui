import { motionDefaults } from '../../../../core/base/motion-config';

// Incoming letters start after outgoing letters have begun to leave.
export const IN_DELAY_FACTOR = motionDefaults.textReveal.inDelayFactor;
export const COLLAPSE_SIZE_DELAY_FACTOR = motionDefaults.textReveal.collapseDelayFactor;
/** Layout coordinates keep the wave stable under transformed ancestors. */
export function applyWaveOrder(layer: Element) {
  const chars = layer.querySelectorAll<HTMLElement>('[data-reveal-char]');
  if (chars.length === 0) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const items: { el: HTMLElement; x: number; y: number }[] = [];

  chars.forEach((el) => {
    const x = el.offsetLeft;
    const y = el.offsetTop;
    items.push({ el, x, y });
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });

  const range = maxX - minX + (maxY - minY) || 1;
  items.forEach(({ el, x, y }) => {
    const t = (x - minX + (y - minY)) / range;
    el.style.setProperty('--t', `${t}`);
  });
}
