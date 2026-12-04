import type { Options } from './Preset.types';
import { resolveCanonicalPresetProps } from './PresetResolver';
import '#frontend-generated/Preset/du.g.css';
import '#frontend-generated/Preset/dpu.g.css';
import styles from '#frontend-generated/Preset/du.g.module.css';

/** Pure and SSR-safe, including arbitrary runtime props on a native host. */
export function resolve<P extends object>(input: P, options: Options = {}) {
    return resolveCanonicalPresetProps(input, options, styles);
}
