import type { PresetOptions } from './Preset.types';
import { resolveCanonicalPresetProps } from './PresetResolver';
import './du.g.css';
import './dpu.g.css';
import styles from './du.g.module.css';

/** Pure and SSR-safe, including arbitrary runtime props on a native host. */
export function resolvePresetProps<P extends object>(input: P, options: PresetOptions = {}) {
    return resolveCanonicalPresetProps(input, options, styles);
}
