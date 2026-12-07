/** Shared class names used by the theme projection and its CSS emitter. */
const themeClass = (axis: string) => (name: string) => `sk_${axis}_${name.replace(/-/g, '_')}`;

export const fillClass = themeClass('fill');
export const borderClass = themeClass('border');
export const textClass = themeClass('text');
