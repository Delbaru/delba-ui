'use client';

import type { ButtonHTMLAttributes, CSSProperties } from 'react';
import { resolvePresetProps } from '../../../src/core/Preset';
import { PRESET_STATES } from '../../../src/core/Preset/Preset.config';
import { PreparedSurfaceFixture, PresetMixedFixture } from './prepared';
import { Text } from '../../../src/components/Text/Text';
import { TYPOGRAPHY_FIELDS, type TextVariantName } from '../../../src/core/base/typography';

function dom(result: { className: string; style: CSSProperties; state?: unknown }) {
    return {
        className: result.className,
        style: result.style,
        state: typeof result.state === 'string' ? result.state : undefined,
    };
}

const nativeCases: readonly [string, ButtonHTMLAttributes<HTMLButtonElement>][] = [
    ['aria-disabled', { 'aria-disabled': true }],
    ['aria-error', { 'aria-invalid': 'grammar' }],
    ['aria-valid', { 'aria-invalid': 'false' }],
    ['aria-active', { 'aria-current': 'page' }],
    ['aria-pressed', { 'aria-pressed': true }],
    ['aria-open', { 'aria-expanded': true }],
    ['aria-checked', { 'aria-checked': true }],
    ['aria-selected', { 'aria-selected': true }],
    ['disabled', { disabled: true }],
    ['native-focus-hover-press', {}],
];

const explicitCases = [
    'none', ...PRESET_STATES, 'hover focus active', 'hover error', 'hover disabled',
    'focusVisible checked selected', 'pressed open disabled',
];

/** Mount through the actual Next renderer in BOTH revisions. Supply the same
 * runtime-only custom-property name from the host, not a literal in inventory.
 * IDs stay stable so the browser probe compares computed styles, not class hashes. */
export function PresetCascadeFixture({ runtimeVariable }: { runtimeVariable: string }) {
    if (!/^--[a-z][a-z0-9-]*$/.test(runtimeVariable)) throw new Error('Expected runtime-only CSS variable name');
    const value = 'var(' + runtimeVariable + ')';
    const role = (Object.hasOwn(TYPOGRAPHY_FIELDS, 'p1') ? 'p1' : 'body') as TextVariantName;
    const missing = 'var(' + runtimeVariable + '-missing)';
    const lower = Object.fromEntries(PRESET_STATES.map((name, index) => [name, {
        p: [index + 2, null, index + 4],
        pt: [index + 20, index + 21, null],
        bg: 'rgb(' + (index + 20) + ',40,60)',
        opacity: (index + 1) / 20,
    }]));
    const upper = Object.fromEntries(PRESET_STATES.map((name, index) => [name, {
        p: [index + 35, index + 36, null],
        pt: [null, index + 50, index + 51],
        color: value,
        opacity: (index + 10) / 30,
    }]));
    const visual = {
        preset: {
            p: [12, 13, 14],
            pt: [25, 26, 27],
            bg: 'rgb(90,80,70)',
            states: lower,
        },
        p: [30, null, 31],
        pt: [null, 32, null],
        color: value,
        states: upper,
    };
    const field = resolvePresetProps({
        ...visual,
        gap: [11, 12, 13],
        w: [161.123, 142.234, 173.345],
        color: value,
        states: { error: { bg: value }, disabled: { opacity: 0.6 } },
    }, { target: 'field' });
    const fieldRoot = resolvePresetProps({
        ...field,
        gap: [8, 4, 9],
        w: [191.123, null, 195.345],
    });
    const childRoot = resolvePresetProps({ color: 'rgb(240,15,20)', bg: 'rgb(5,6,7)' });
    const old = resolvePresetProps({ w: [127.234, 128.345, 129.456], opacity: 0.731, states: { open: { color: value } } });
    const composed = resolvePresetProps({ ...old, w: [131.567, null, 132.678], state: 'open' });
    const invalid = resolvePresetProps({ preset: { states: { hover: { opacity: 0.25 } } }, opacity: missing, state: 'hover' });
    const wide = resolvePresetProps({ color: 'inherit', opacity: 'inherit', overflow: 'initial', cursor: 'revert-layer' });
    const localStyle = { [runtimeVariable]: 'rgb(25,50,75)', '--rpx': '1px', '--du-runtime-width': '180px', color: 'rgb(10,20,30)' } as CSSProperties;

    return (
        <section data-preset-probe="" style={localStyle}>
            <div data-preset-probe-compiled="">
                <PreparedSurfaceFixture />
            </div>
            <Text
                data-preset-probe-node="typography-partial"
                preset={{ variant: role }}
                fontWeight={600}
                rows={2}
                color={value}
            >
                Heading with an explicit weight
            </Text>
            <PresetMixedFixture color={value} width="var(--du-runtime-width)" />
            {explicitCases.map(flags => (
                <button
                    key={flags}
                    type="button"
                    data-preset-probe-node={'state-' + flags}
                    {...dom(resolvePresetProps({ ...visual, state: flags === 'none' ? undefined : flags }))}
                >
                    {flags}
                </button>
            ))}
            {nativeCases.map(([id, attrs]) => (
                <button
                    key={id}
                    type="button"
                    {...attrs}
                    data-preset-probe-node={'native-' + id}
                    {...dom(resolvePresetProps({ ...visual, ...attrs }))}
                >
                    {id}
                </button>
            ))}
            <details open data-preset-probe-node="native-details-open" {...dom(resolvePresetProps(visual))}>
                <summary>Open</summary>
            </details>
            <input type="checkbox" defaultChecked data-preset-probe-node="native-checked" {...dom(resolvePresetProps(visual))} />
            <label data-preset-probe-node="native-label-checked" {...dom(resolvePresetProps(visual))}>
                <input type="checkbox" defaultChecked />
            </label>
            <label data-preset-probe-node="native-label-disabled" {...dom(resolvePresetProps(visual))}>
                <input disabled />
            </label>
            <div {...{ state: 'selected' }}>
                <button type="button" data-preset-probe-node="native-selected-descendant" {...dom(resolvePresetProps(visual))}>
                    Selected ancestor
                </button>
            </div>
            <label data-preset-probe-node="field-root-composed" {...dom(fieldRoot)}>
                <input
                    {...dom(childRoot)}
                    data-ui-preset-field=""
                    data-preset-probe-node="field-child"
                    style={{ ...childRoot.style, [runtimeVariable]: 'rgb(200,100,50)' } as CSSProperties}
                />
            </label>
            <label data-preset-probe-node="field-native-state" {...dom(resolvePresetProps(visual, { target: 'field' }))}>
                <input data-ui-preset-field="" data-preset-probe-node="field-native-state-child" {...{ state: 'error' }} />
            </label>
            <div data-preset-probe-node="root-composed" {...dom(composed)} />
            <div data-preset-probe-node="invalid-at-computed-value" {...dom(invalid)} />
            <div style={{ color: 'rgb(30,40,50)', opacity: 0.72 }}>
                <div data-preset-probe-node="css-wide" {...dom(wide)} />
            </div>
            <div
                data-preset-probe-node="inline-override"
                {...dom(resolvePresetProps({ ...visual, style: { paddingTop: 1 } }))}
            />
        </section>
    );
}
