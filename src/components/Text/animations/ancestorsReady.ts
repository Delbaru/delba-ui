import { revealAnimationNames, revealPausedAnimationNames } from '#core/Motion';

/** Родительский reveal может уже пересекать экран, но ещё ждать свой stagger/delay. */
export function ancestorsReady(node: HTMLElement): boolean {
  const CSSAnimationConstructor = node.ownerDocument.defaultView?.CSSAnimation;
  if (!CSSAnimationConstructor) return true;

  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent.getAttribute('data-reveal-state') === 'wait') return false;
    for (const animation of parent.getAnimations()) {
      if (
        !(animation instanceof CSSAnimationConstructor) ||
        !revealAnimationNames.has(animation.animationName)
      )
        continue;
      if (revealPausedAnimationNames.has(animation.animationName)) return false;
      if (animation.effect?.getComputedTiming().progress == null) return false;
      // backwards fill has progress 0 during delay: use local time, not eased progress.
      const delay = Number(animation.effect?.getTiming().delay ?? 0);
      if (Number(animation.currentTime ?? 0) < delay) return false;
    }
  }
  return true;
}
