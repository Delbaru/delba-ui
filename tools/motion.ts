import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isMotionTimingName, motionTimingVariable } from '../src/core/base/motion-timing';
import {
    isMotionDistanceName,
    motionDistanceVariable,
    normalizeMotionDistance,
} from '../src/core/base/distance';
import type { FrontendMotion, FrontendMotionSettings, UiMotion } from './config';
import { defaultMotion } from './visual/default-motion';
import { normalizeObserverMargin } from '../src/core/base/observer-margin';
import {
    MOTION_DEFAULTS,
    SCROLL_DEFAULTS,
    isDefaultTime,
    motionDefaultVariable,
    resolveMotionDefaults,
    CAROUSEL_BEHAVIOR_DEFAULTS,
    resolveCarouselBehavior,
} from '../src/core/base/motion-defaults';
import {
    DEFAULT_EASING_ROLES,
    easingPresetName,
    resolveEasingPreset,
    type SerializedEasing,
    type Role as MotionEasingRole,
} from '../src/core/base/easing';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(KIT, '.delba', 'frontend', '_motion.scss');
const OUTPUT_TS = path.join(KIT, '.delba', 'frontend', 'motion-config.ts');

function isRecord(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function assertOnlyKeys(
    value: Record<string, unknown>,
    allowed: readonly string[],
    prefix: string,
): void {
    const extras = Object.keys(value).filter((key) => !allowed.includes(key));
    if (extras.length > 0) throw new Error(`${prefix}.${extras[0]} is not allowed`);
}

/** Validate the exact public motion shape before any build/check/test command can mutate files. */
export function validateMotion(value: unknown): asserts value is UiMotion | undefined {
    if (value === undefined) return;
    if (!isRecord(value)) throw new Error('motion must be an object');
    assertOnlyKeys(
        value,
        ['timing', 'distance', 'visibility', 'defaults', 'carousel', 'easing', 'inView', 'scroll'],
        'motion',
    );
    if (value.carousel !== undefined) {
        if (!isRecord(value.carousel)) throw new Error('motion.carousel must be an object');
        assertOnlyKeys(value.carousel, Object.keys(CAROUSEL_BEHAVIOR_DEFAULTS), 'motion.carousel');
        for (const [key, setting] of Object.entries(value.carousel)) {
            if (key === 'orientation' ? setting !== 'horizontal' && setting !== 'vertical' : typeof setting !== 'boolean')
                throw new Error(`motion.carousel.${key} must be ${key === 'orientation' ? 'horizontal or vertical' : 'boolean'}`);
        }
    }
    if (value.inView !== undefined) {
        if (!isRecord(value.inView)) throw new Error('motion.inView must be an object');
        assertOnlyKeys(value.inView, ['rootMargin', 'threshold'], 'motion.inView');
        if (normalizeObserverMargin(value.inView.rootMargin) === null)
            throw new Error('motion.inView.rootMargin must name four sides in px/%');
        if (
            typeof value.inView.threshold !== 'number' ||
            !Number.isFinite(value.inView.threshold) ||
            value.inView.threshold < 0 ||
            value.inView.threshold > 1
        )
            throw new Error('motion.inView.threshold must be between 0 and 1');
    }
    if (value.scroll !== undefined) {
        if (!isRecord(value.scroll)) throw new Error('motion.scroll must be an object');
        assertOnlyKeys(
            value.scroll,
            [
                'duration',
                'minDuration',
                'maxDuration',
                'durationPerScreen',
                'lerp',
                'offset',
                'easing',
            ],
            'motion.scroll',
        );
        for (const key of ['duration', 'minDuration', 'maxDuration', 'durationPerScreen']) {
            const seconds = value.scroll[key];
            if (
                seconds !== undefined &&
                (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0)
            )
                throw new Error(`motion.scroll.${key} must be non-negative seconds`);
        }
        const minimum = value.scroll.minDuration ?? SCROLL_DEFAULTS.minDuration;
        const maximum = value.scroll.maxDuration ?? SCROLL_DEFAULTS.maxDuration;
        if (Number(minimum) > Number(maximum))
            throw new Error('motion.scroll.minDuration must not exceed maxDuration');
        if (
            value.scroll.lerp !== undefined &&
            (typeof value.scroll.lerp !== 'number' ||
                !Number.isFinite(value.scroll.lerp) ||
                value.scroll.lerp < 0 ||
                value.scroll.lerp > 1)
        )
            throw new Error('motion.scroll.lerp must be between 0 and 1');
        if (
            value.scroll.offset !== undefined &&
            typeof value.scroll.offset !== 'string' &&
            (typeof value.scroll.offset !== 'number' || !Number.isFinite(value.scroll.offset))
        )
            throw new Error('motion.scroll.offset must be a CSS length or number');
        if (value.scroll.easing !== undefined && easingPresetName(value.scroll.easing) === null)
            throw new Error('motion.scroll.easing must be a motionEasing preset');
    }
    if ('visibility' in value) {
        if (!isRecord(value.visibility)) throw new Error('motion.visibility must be an object');
        assertOnlyKeys(value.visibility, ['rootMargin'], 'motion.visibility');
        if (normalizeObserverMargin(value.visibility.rootMargin) === null)
            throw new Error(
                'motion.visibility.rootMargin must name top/right/bottom/left in px/% (or a legacy margin string)',
            );
    }
    if (value.defaults !== undefined) {
        if (!isRecord(value.defaults)) throw new Error('motion.defaults must be an object');
        assertOnlyKeys(value.defaults, Object.keys(MOTION_DEFAULTS), 'motion.defaults');
        for (const [group, values] of Object.entries(value.defaults)) {
            if (!isRecord(values)) throw new Error(`motion.defaults.${group} must be an object`);
            const defaults = MOTION_DEFAULTS[group as keyof typeof MOTION_DEFAULTS];
            assertOnlyKeys(values, Object.keys(defaults), `motion.defaults.${group}`);
            for (const [key, amount] of Object.entries(values)) {
                if (isDefaultTime(key) && isMotionTimingName(amount)) continue;
                if (
                    typeof amount !== 'number' ||
                    !Number.isFinite(amount) ||
                    (amount < 0 && key !== 'rotate' && key !== 'translateZ')
                ) {
                    throw new Error(
                        `motion.defaults.${group}.${key} must be finite${isDefaultTime(key) ? ' seconds or a timing name' : ''}`,
                    );
                }
                if (
                    (key === 'threshold' ||
                        key === 'ease' ||
                        key === 'restEase' ||
                        key === 'lerp' || key === 'edgeResistance') &&
                    (amount < 0 || amount > 1)
                )
                    throw new Error(`motion.defaults.${group}.${key} must be between 0 and 1`);
            }
        }
    }
    if (value.easing !== undefined) {
        if (!isRecord(value.easing)) throw new Error('motion.easing must be an object');
        assertOnlyKeys(value.easing, Object.keys(DEFAULT_EASING_ROLES), 'motion.easing');
        for (const [role, preset] of Object.entries(value.easing)) {
            if (easingPresetName(preset) === null)
                throw new Error(`motion.easing.${role} must be a motionEasing preset`);
        }
    }

    if (!('timing' in value)) throw new Error('motion.timing is required');
    const timing = value.timing;
    if (!isRecord(timing)) throw new Error('motion.timing must be an object');
    const entries = Object.entries(timing);
    if (entries.length === 0) throw new Error('motion.timing must contain at least one duration');

    for (const [name, duration] of entries) {
        if (!isMotionTimingName(name))
            throw new Error(`motion.timing.${name} must be a camelCase name`);
        if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
            throw new Error(
                `motion.timing.${name} must be a finite non-negative number of seconds`,
            );
        }
    }

    if ('distance' in value) {
        const distance = value.distance;
        if (!isRecord(distance)) throw new Error('motion.distance must be an object');
        for (const [name, amount] of Object.entries(distance)) {
            if (!isMotionDistanceName(name))
                throw new Error(`motion.distance.${name} must be a camelCase name`);
            if (
                normalizeMotionDistance(amount) === null ||
                (typeof amount === 'number' && amount < 0) ||
                (typeof amount === 'string' && !amount.endsWith('%'))
            ) {
                throw new Error(
                    `motion.distance.${name} must be a finite non-negative number of rpx or a non-negative percentage`,
                );
            }
        }
    }
}

function mergeSection<T extends object>(defaults: T, input: Partial<T> | undefined, path: string): T {
    if (input !== undefined && !isRecord(input)) throw new Error(`${path} must be an object`);
    return { ...defaults, ...input };
}

/** Resolve shared defaults once through the same author rules used by CSS and runtime. */
export function resolveMotionSettings(settings: FrontendMotionSettings | undefined): FrontendMotion {
    if (settings !== undefined && !isRecord(settings)) throw new Error('motion must be an object');
    const base: FrontendMotion = defaultMotion;
    const motion = {
        ...settings,
        timing: mergeSection(base.timing, settings?.timing, 'motion.timing'),
        visibility: mergeSection(base.visibility, settings?.visibility, 'motion.visibility'),
        inView: mergeSection(base.inView, settings?.inView, 'motion.inView'),
    };
    validateMotion(motion);
    return {
        ...motion,
        distance: { ...motion.distance },
        defaults: resolveMotionDefaults(motion.defaults),
        carousel: resolveCarouselBehavior(motion.carousel),
        easing: { ...base.easing, ...motion.easing },
        scroll: { ...base.scroll, ...motion.scroll },
    };
}

function renderMotionScss(motion: FrontendMotion): string {
    const declarations = Object.entries(motion.timing).map(
        ([name, seconds]) => `  ${motionTimingVariable(name)}: ${seconds}s;`,
    );
    declarations.push(
        `  --t-m-visibility-root-margin: ${normalizeObserverMargin(motion.visibility.rootMargin)};`,
    );
    for (const [name, value] of Object.entries(motion.distance)) {
        declarations.push(
            `  ${motionDistanceVariable(name)}: ${typeof value === 'number' ? `calc(var(--rpx) * ${value})` : value};`,
        );
    }
    for (const [group, values] of Object.entries(motion.defaults)) {
        for (const [key, value] of Object.entries(values)) {
            const css = isDefaultTime(key)
                ? typeof value === 'number'
                    ? `${value}s`
                    : `var(${motionTimingVariable(value)})`
                : key === 'distance'
                  ? `calc(var(--rpx) * ${value})`
                  : String(value);
            declarations.push(`  ${motionDefaultVariable(group, key)}: ${css};`);
        }
    }
    for (const [role, name] of Object.entries(resolveEasing(motion)))
        declarations.push(`  --t-t-f-${role}: ${resolveEasingPreset(name).css};`);
    return `// AUTO-GENERATED: tools/motion.ts (delba.config.ts → delbaFrontend). Do not edit.\n:root {\n${declarations.join('\n')}\n}\n`;
}

function resolveEasing(motion: FrontendMotion): Record<MotionEasingRole, SerializedEasing> {
    return Object.fromEntries(
        Object.entries(motion.easing).map(([role, value]) => [role, easingPresetName(value)]),
    ) as Record<MotionEasingRole, SerializedEasing>;
}

function renderMotionTs(motion: FrontendMotion): string {
    const runtime = {
        timing: motion.timing,
        defaults: motion.defaults,
        carousel: motion.carousel,
        easing: resolveEasing(motion),
        inView: {
            rootMargin: normalizeObserverMargin(motion.inView.rootMargin),
            threshold: motion.inView.threshold,
        },
        scroll: { ...motion.scroll, easing: easingPresetName(motion.scroll.easing) },
    };
    return `// AUTO-GENERATED: tools/motion.ts. Do not edit.\nimport type { RuntimeMotionConfig } from './base/motion-defaults';\nexport const MOTION_CONFIG: RuntimeMotionConfig = ${JSON.stringify(runtime)};\n`;
}

export function motionScss(motion?: FrontendMotionSettings): string {
    return renderMotionScss(resolveMotionSettings(motion));
}

export function motionTs(motion?: FrontendMotionSettings): string {
    return renderMotionTs(resolveMotionSettings(motion));
}

function writeIfChanged(file: string, content: string): boolean {
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
    fs.writeFileSync(file, content, 'utf8');
    return true;
}

/** Write the kit-owned partial only when its generated contents changed. */
export function generateMotion(motion: FrontendMotion, output = OUTPUT, runtimeOutput = OUTPUT_TS): boolean {
    const css = renderMotionScss(motion);
    const runtime = renderMotionTs(motion).replace("'./base/motion-defaults'", "'@delba/frontend/generated-types'");
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.mkdirSync(path.dirname(runtimeOutput), { recursive: true });
    return [writeIfChanged(output, css), writeIfChanged(runtimeOutput, runtime)].some(Boolean);
}

/** Write a generated partial to a target path (also used to test write-if-changed behavior). */
export function writeMotionScss(file: string, motion?: UiMotion): boolean {
    return writeIfChanged(file, motionScss(motion));
}
