import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from '../../../src/core/Preset';
import { compiledPresetPrograms, compiledPresetSurfaces, compiledPresetBundleEntries, compiledPresetVersion } from '#frontend-generated/Preset/Preset.generated';
import { PRESET_ROOT_CLASS, PRESET_FIELD_CLASS, compiledPresetClass, compiledPresetId, expandPresetClass, ownsPresetMarker, programSlots, presetMarkerName, presetVariableSlot, presetRootClass } from '../../../src/core/Preset/PresetPrograms';
import { PRESET_BANDS } from '../../../src/core/Preset/Preset.config';
import { resolvePresetValues } from '../../../src/core/Preset/PresetResolver';

test('native destination selection shares preset precedence without compiling CSS', () => {
    const input: Record<string, unknown> = {
        preset: { root_w: 40, states: { expanded: { root_w: 80, r: 8 } } },
        state: 'expanded',
        root_w: 48,
        w: 16,
    };
    const values = resolvePresetValues(input, { defaults: { root_h: 32 } });
    assert.equal(values.root_w, 48, 'explicit props override custom state and preset values');
    assert.equal(values.root_h, 32);
    assert.equal(values.r, 8, 'custom state can determine the native frame destination');
    assert.equal(values.w, 16);
    assert.equal(values.state, 'expanded');
    assert.equal(Object.hasOwn(values, 'className'), false);
    assert.equal(Object.hasOwn(values, 'style'), false);
    assert.equal(Object.hasOwn(values, 'preset'), false);
    assert.equal(Object.hasOwn(values, 'states'), false);
});

test('align_self presets project onto the root including state and explicit override tiers', () => {
    const result = resolve({
        preset: {
            align_self: ['start', 'stretch', 'center'],
            states: {
                hover: {
                    align_self: ['end', 'end', 'end'],
                },
            },
        },
        align_self: ['auto', null, 'flex_end'],
    });
    assert.equal(variables(result)['--preset-d-explicit-align-self'], 'auto');
    assert.equal(variables(result)['--preset-m-explicit-align-self'], undefined);
    assert.equal(variables(result)['--preset-t-explicit-align-self'], 'flex-end');
    assert.equal(variables(result)['--preset-d-hover-align-self'], 'end');
});

test('focus outlines and text wrapping retain native state and responsive override tiers', () => {
    const preset = {
        text_decoration: 'none',
        overflow_wrap: 'anywhere',
        text_wrap: 'pretty',
        states: { focus_visible: { outline: '2px solid red', outline_offset: 4 } },
    };
    const defaults = variables(resolve({ preset }));
    for (const band of ['d', 'm', 't']) {
        assert.equal(defaults[`--preset-${band}-base-text-wrap`], 'pretty');
        assert.equal(defaults[`--preset-${band}-focus_visible-outline-offset`], 'calc(var(--rpx) * 4)');
    }
    const result = resolve({
        preset,
        text_wrap: [null, 'wrap', null],
        states: { focus_visible: { outline_offset: [-2, null, 'var(--s-container)'] } },
    });
    const style = variables(result);
    assert.equal(style['--preset-d-base-text-decoration'], 'none');
    assert.equal(style['--preset-d-base-overflow-wrap'], 'anywhere');
    // Explicit props replace each whole preset field; null emits no band slot.
    for (const band of ['d', 'm', 't'])
        assert.equal(style[`--preset-${band}-base-text-wrap`], undefined);
    assert.equal(style['--preset-d-explicit-text-wrap'], undefined);
    assert.equal(style['--preset-t-explicit-text-wrap'], undefined);
    assert.equal(style['--preset-m-explicit-text-wrap'], 'wrap');
    assert.equal(style['--preset-d-focus_visible-outline'], '2px solid red');
    assert.equal(style['--preset-m-focus_visible-outline-offset'], undefined);
    assert.equal(style['--preset-m-explicit_focus_visible-outline-offset'], undefined);
    assert.equal(style['--preset-d-explicit_focus_visible-outline-offset'], 'calc(var(--rpx) * -2)');
    assert.equal(style['--preset-t-explicit_focus_visible-outline-offset'], 'var(--s-container)');
    assert.equal('outline' in result, false);
    assert.equal('text_decoration' in result, false);
});

/** Inspect both stylesheet-backed slots and dynamic variables. The CSS
 * integration fixture separately checks that the emitted rules own these
 * exact variables and selectors. Do not assume every slot is inline. */
function variables(props: { style?: unknown; className?: string }): Record<string, unknown> {
    const names = new Set((props.className?.split(' ') ?? []).flatMap(name =>
        (['root', 'field'] as const).flatMap(target => expandPresetClass(name, target, compiledPresetBundleEntries))));
    const values: Record<string, unknown> = {};
    for (const [anchor, fragments] of Object.entries(compiledPresetPrograms)) {
        for (const fragment of fragments ?? []) for (const target of ['root', 'field'] as const) {
            if (!names.has(compiledPresetClass(fragment.id, target))) continue;
            for (const { band, tier, property, value } of programSlots(anchor, fragment)) {
                for (const item of band === 'a' ? PRESET_BANDS : [band])
                    values[`--preset-${target === 'field' ? 'field-' : ''}${item}-${tier}-${property}`] = value;
            }
        }
    }
    for (const [name, value] of Object.entries(props.style ?? {})) {
        for (const target of ['root', 'field'] as const) {
            const slot = typeof value === 'string' ? presetVariableSlot(name, value, target) : undefined;
            if (slot) for (const band of slot.band === 'a' ? PRESET_BANDS : [slot.band])
                values[`--preset-${target === 'field' ? 'field-' : ''}${band}-${slot.tier}-${slot.property}`] = slot.value;
        }
    }
    return { ...values, ...(props.style as Record<string, unknown>) };
}

test('registry precedence survives reversed property order in all tiers', () => {
    const layout = { p: [4, 8, 12], pl: [12, 16, 20] };
    const reversed = Object.fromEntries(Object.entries(layout).reverse());
    const applyLayout = (values: typeof layout) => resolve({
        preset: { ...values, states: { hover: values } },
        ...values,
        states: { hover: values },
    });
    const expected = applyLayout(layout);
    const actual = applyLayout(reversed as typeof layout);
    assert.deepEqual(variables(actual), variables(expected));
    assert.equal(actual.className, expected.className);
    assert.equal(variables(actual)['--preset-d-explicit-padding-left'], 'calc(var(--rpx) * 12)');
    assert.equal(variables(actual)['--preset-m-explicit_hover-padding-left'], 'calc(var(--rpx) * 16)');
    assert.equal(variables(actual)['--preset-t-explicit_hover-padding-left'], 'calc(var(--rpx) * 20)');
});

test('raw explicit states retain prototype getters and non-enumerable registry values', () => {
    class Hover {
        get w() { return 12; }
    }
    const hover = Object.defineProperty(new Hover(), 'bg', { value: 'red' });
    const result = resolve({ states: { hover } });
    for (const band of ['d', 'm', 't']) {
        assert.equal(variables(result)[`--preset-${band}-explicit_hover-width`], 'calc(var(--rpx) * 12)');
        assert.equal(variables(result)[`--preset-${band}-explicit_hover-background`], 'red');
    }
});

test('color inheritance resolves at the element instead of inheriting another preset tier', () => {
    const result = resolve({
        preset: { color: 'red', states: { hover: { color: 'inherit' } } },
        color: 'inherit',
        states: { focus: { color: 'inherit' } },
    });
    assert.equal(result.color, 'inherit', 'Native models keep the authored color prop');
    for (const band of ['d', 'm', 't']) {
        for (const tier of ['explicit', 'hover', 'explicit_focus'])
            assert.equal(variables(result)[`--preset-${band}-${tier}-color`], 'currentColor');
    }
});

test('preset defaults retain full native props and ignore undefined overrides', () => {
    const ref = { current: null };
    const onClick = () => undefined;
    const result = resolve({
        preset: { h: [32, 32, 32], bg: ['red', 'red', 'red'] },
        h: undefined,
        bg: ['blue', null, 'green'],
        ref,
        onClick,
        'data-items': ['a', 'b'],
        'aria-label': 'Save',
    });
    assert.deepEqual(result.h, [32, 32, 32]);
    assert.deepEqual(result.bg, ['blue', null, 'green']);
    assert.equal(result.ref, ref);
    assert.equal(result.onClick, onClick);
    assert.deepEqual(result['data-items'], ['a', 'b']);
    assert.equal(result['aria-label'], 'Save');
    assert.equal('preset' in result, false);
    assert.equal(variables(result)['--preset-d-explicit-background'], 'blue');
    assert.equal(variables(result)['--preset-m-explicit-background'], undefined);
});

test('states merge by name and field while explicit styles have their own final tier', () => {
    const result = resolve({
        preset: {
            border: ['1px solid red', '1px solid red', '1px solid red'],
            states: { hover: { bg: ['red', 'red', 'red'], opacity: 0.4 } },
        },
        border_color: ['blue', 'blue', 'blue'],
        states: { hover: { opacity: 0.8 } },
    });
    const style = variables(result);
    assert.equal(style['--preset-d-hover-background'], 'red');
    assert.equal(style['--preset-d-hover-opacity'], undefined);
    assert.equal(style['--preset-d-explicit-border-color'], 'blue');
    assert.equal(style['--preset-d-explicit_hover-opacity'], '0.8');
    assert.equal('states' in result, false);
});

test('custom state flags resolve visual defaults and retain the existing state contract', () => {
    const result = resolve({
        preset: { states: { warning: { bg: ['orange', 'orange', 'orange'], p: [8, 8, 8] } } },
        state: ['warning', 'selected'],
        p: [12, 12, 12],
        disabled: true,
    });
    assert.equal(result.state as unknown, 'warning selected disabled');
    assert.deepEqual(result.p, [12, 12, 12]);
    assert.equal(variables(result)['--preset-d-base-background'], 'orange');
    assert.equal(variables(result)['--preset-d-explicit-padding'], 'calc(var(--rpx) * 12)');
});

test('native and ARIA state flags are available in SSR output without handlers', () => {
    const result = resolve({
        checked: true,
        'aria-expanded': true,
        'aria-invalid': 'grammar',
        'aria-pressed': true,
        states: { checked: { opacity: 0.9 }, disabled: { opacity: 0.3 } },
    });
    assert.equal((result as { state?: string }).state, 'checked open error pressed');
    assert.equal(variables(result)['--preset-d-explicit_checked-opacity'], '0.9');
    assert.equal(variables(result)['--preset-d-explicit_disabled-opacity'], '0.3');
    assert.equal('onMouseEnter' in result, false);
    assert.equal('onPointerDown' in result, false);
});

test('scalar values and nested responsive space use the shared grid and number formatters', () => {
    const result = resolve({
        p: [[4, 12], [0, 8], null],
        columns: [3, 1, 2],
        font_size: 13,
        border_width: 1,
        opacity: 0.5,
        line_height: 1.25,
    });
    const style = variables(result);
    assert.equal(
        style['--preset-d-explicit-padding'],
        'calc(var(--rpx) * 4) calc(var(--rpx) * 12) calc(var(--rpx) * 4) calc(var(--rpx) * 12)',
    );
    assert.equal(style['--preset-t-explicit-padding'], undefined);
    assert.equal(style['--preset-d-explicit-grid-template-columns'], 'repeat(3, minmax(0, 1fr))');
    assert.equal(style['--preset-d-explicit-font-size'], 'calc(var(--rpx) * 13)');
    assert.equal(style['--preset-d-explicit-border-width'], 'calc(var(--rpx) * 1)');
    assert.equal(style['--preset-d-explicit-line-height'], '1.25');
    assert.equal(style['--preset-d-explicit-opacity'], '0.5');
    for (const band of ['d', 'm', 't']) {
        assert.equal(style[`--preset-${band}-explicit-font-size`], 'calc(var(--rpx) * 13)');
        assert.equal(style[`--preset-${band}-explicit-border-width`], 'calc(var(--rpx) * 1)');
        assert.equal(style[`--preset-${band}-explicit-line-height`], '1.25');
    }
    assert.equal('opacity' in result, false);
});

test('uncompiled values retain the isolated native fallback without duplicate base slots', () => {
    const value = 'var(--delba-preset-unknown-unit-fixture)';
    const result = resolve({ bg: [value, value, value] });
    assert.ok(result.className.split(' ').includes(presetMarkerName('a', 'explicit', 'background', 'root')));
    assert.ok(result.className.split(' ').includes(presetRootClass(compiledPresetVersion, 'canonical')));
    assert.equal(variables(result)['--preset-d-base-background'], undefined);
    assert.equal((result.style as Record<string, unknown>)['--' + presetMarkerName('a', 'explicit', 'background', 'root')], value);
});

test('field destination keeps root attributes and puts no internal options on DOM', () => {
    const result = resolve(
        { id: 'field', preset: { h: [32, 32, 32] } },
        { target: 'field' },
    );
    assert.equal(result.id, 'field');
    assert.ok((result as { className?: string }).className?.split(' ').includes(PRESET_FIELD_CLASS));
    assert.equal('target' in result, false);
});

test('field variables remain separate when its native root resolves layout props again', () => {
    const field = resolve({ gap: [12, 12, 12], font: 'body' }, { target: 'field' });
    const root = resolve({ ...field, gap: [8, 4, 8] });
    assert.equal(variables(root)['--preset-field-d-explicit-gap'], 'calc(var(--rpx) * 12)');
    assert.equal(variables(root)['--preset-d-explicit-gap'], 'calc(var(--rpx) * 8)');
    assert.equal(variables(root)['--preset-field-d-explicit-font-size'], 'var(--type-body-font-size)');
    assert.ok(root.className.split(' ').includes(PRESET_FIELD_CLASS));
});

test('runtime preset input cannot introduce behavior or native value defaults', () => {
    const onClick = () => undefined;
    const result = resolve({
        preset: { onClick, value: 'hidden', disabled: true, h: [32, 32, 32] },
    });
    assert.equal('onClick' in result, false);
    assert.equal('value' in result, false);
    assert.equal('disabled' in result, false);
    assert.deepEqual((result as { h?: number[] }).h, [32, 32, 32]);
});

test('responsive arrays remain exactly desktop mobile tablet', () => {
    assert.throws(() => resolve({ p: [4, 8] }), /desktop, mobile, tablet/);
    assert.throws(() => resolve({ p: [4, undefined, 8] }), /null to skip/);
});

test('unknown responsive broadcasts use one variable and compose skipped bands', () => {
    const value = 301.271829;
    const first = resolve({ w: [value, value, value] });
    assert.equal(Object.keys(first.style).length, 1);
    assert.equal(first.className.split(' ').filter(name => ownsPresetMarker(name, 'root')).length, 1);
    for (const band of PRESET_BANDS) assert.equal(variables(first)[`--preset-${band}-explicit-width`], `calc(var(--rpx) * ${value})`);
    const next = resolve({ ...first, w: [12, null, 17] });
    assert.equal(variables(next)['--preset-m-explicit-width'], `calc(var(--rpx) * ${value})`);
    assert.equal(variables(next)['--preset-d-explicit-width'], 'calc(var(--rpx) * 12)');
});

test('native Text rows never project to CSS grid while Grid keeps its rows', () => {
    const text = resolve({ preset: { rows: 2 }, rows: 3 }, { nativeOnly: ['rows'] });
    assert.equal(text.rows, 3);
    assert.equal(Object.keys(variables(text)).some(name => name.includes('grid-template-rows')), false);
    const grid = resolve({ rows: 3 });
    assert.equal(variables(grid)['--preset-d-explicit-grid-template-rows'], 'repeat(3, minmax(0, 1fr))');
});

test('re-resolving the same surface retains previously resolved style-only and state slots', () => {
    const first = resolve({
        cursor: 'pointer', gap: 8, states: { hover: { bg: 'var(--first-pass-hover)' } },
    });
    const next = resolve({ ...first, gap: 12 });
    assert.equal(variables(next)['--preset-d-explicit-gap'], 'calc(var(--rpx) * 12)');
    assert.equal(variables(next)['--preset-d-explicit-cursor'], 'pointer');
    assert.equal(variables(next)['--preset-d-explicit_hover-background'], 'var(--first-pass-hover)');
});

test('semantic visual defaults stay below authored preset and explicit props', () => {
    const result = resolve({ preset: { font_size: 20 }, font_size: 24 }, {
        defaults: { font_size: 16, line_height: 1.5 },
    });
    assert.equal(variables(result)['--preset-d-explicit-font-size'], 'calc(var(--rpx) * 24)');
    assert.equal(variables(result)['--preset-d-base-line-height'], '1.5');
    assert.equal(result.font_size, 24);
});

test('null bands preserve an earlier composed program while fresh bands replace it', () => {
    const first = resolve({ gap: 8, states: { hover: { cursor: 'pointer' } } });
    const next = resolve({ ...first, gap: [12, null, 16] });
    assert.equal(variables(next)['--preset-d-explicit-gap'], 'calc(var(--rpx) * 12)');
    assert.equal(variables(next)['--preset-m-explicit-gap'], 'calc(var(--rpx) * 8)');
    assert.equal(variables(next)['--preset-t-explicit-gap'], 'calc(var(--rpx) * 16)');
    assert.equal(variables(next)['--preset-d-explicit_hover-cursor'], 'pointer');
});

test('nativeOnly leaves excluded style-only values available to their native owner', () => {
    const result = resolve({ opacity: 0.5, cursor: 'pointer' }, { nativeOnly: ['opacity'] });
    assert.equal(result.opacity, 0.5);
    assert.equal(variables(result)['--preset-d-explicit-opacity'], undefined);
    assert.equal('cursor' in result, false);
});

test('prepared final surfaces avoid planner sorting', () => {
    const surface = Object.values(compiledPresetSurfaces).flatMap(value => value ?? []).find(value =>
        Object.keys(value.instanceStates).length || Object.keys(value.presetStates).length
    );
    assert.ok(surface);
    const values = (props: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(props).map(([name, raw]) => [name, JSON.parse(raw)[1]]));
    const states = (input: Readonly<Record<string, Readonly<Record<string, string>>>>) => Object.fromEntries(Object.entries(input).map(([state, props]) => [state, values(props)]));
    const preset = { ...values(surface.preset), states: states(surface.presetStates) };
    const input = { preset, ...values(surface.instance), states: states(surface.instanceStates) };
    const previous = Array.prototype.sort;
    let result: ReturnType<typeof resolve>;
    try {
        Array.prototype.sort = function () { throw new Error('planner sorting reached'); };
        result = resolve(input, { target: surface.target, nativeOnly: surface.nativeOnly });
    } finally { Array.prototype.sort = previous; }
    assert.ok(result!.className.includes(compiledPresetClass(surface.id, surface.target)));
    assert.equal(Object.keys(result!.style).length, 0);
});
test('stale program namespaces are removed and never reconstructed into a new plan', () => {
    const stale = ['ui_preset_R_000000000000_0', 'duR_________'];
    const result = resolve({ className: stale.join(' '), gap: 8 });
    for (const name of stale) assert.equal(result.className.includes(name), false);
    assert.equal(variables(result)['--preset-d-explicit-gap'], 'calc(var(--rpx) * 8)');
});


test('known body typography survives a mixed surface and an explicit weight override', () => {
    const unknown = 'var(--delba-unseen-heading-test)';
    const result = resolve({ preset: { font: 'body' }, font_weight: 600, cursor: unknown }, { nativeOnly: ['rows'] });
    const dynamic = Object.entries(result.style).flatMap(([name, value]) => {
        const slot = typeof value === 'string' ? presetVariableSlot(name, value, 'root') : undefined;
        return slot ? [slot] : [];
    });
    assert.ok(dynamic.some(slot => slot.property === 'cursor' && slot.value === unknown));
    assert.ok(!dynamic.some(slot => /^(font-|line-height|letter-spacing|text-transform)/.test(slot.property)),
        'known typography is not a runtime value just because cursor is unknown');
    const slots = variables(result);
    for (const band of PRESET_BANDS) {
        assert.equal(slots[`--preset-${band}-base-font-family`], 'var(--type-body-font-family)');
        assert.equal(slots[`--preset-${band}-explicit-font-weight`], '600');
    }
    const programs = result.className.split(' ').filter(name => compiledPresetId(name, 'root'));
    assert.ok(programs.length <= 2 && programs.length > 0, 'residual role and explicit weight use at most two programs');
    assert.ok(programs.every(name => name.length === 12));
});

test('empty root plan preserves consumer classes and inline style without adding a preset anchor', () => {
    const input = { className: 'external', style: { color: 'red', '--duvRCustomColor': 'blue' }, id: 'plain' };
    const result = resolve(input);
    assert.equal(result.className, input.className);
    assert.deepEqual(result.style, input.style);
    assert.equal(result.id, input.id);
});

test('a delivered alias recovers the same slots as its member classes on recomposition', () => {
    // All generated aliases are optional, depending on the project inventory.
    // Compiler fixture tests independently require actual mixed aliases.
    for (const bundle of Object.values(compiledPresetBundleEntries)) {
        if (!bundle) continue;
        const target = bundle.target;
        const base = target === 'field' ? PRESET_FIELD_CLASS + ' ' + PRESET_ROOT_CLASS : PRESET_ROOT_CLASS;
        const style = Object.fromEntries(bundle.members.filter(name => ownsPresetMarker(name, target))
            .map(name => ['--' + name, 'var(--delba-composition-value)']));
        const alias = resolve({ className: base + ' ' + compiledPresetClass(bundle.id, target), style }, { target });
        const expanded = resolve({ className: base + ' ' + bundle.members.join(' '), style }, { target });
        assert.deepEqual(variables(alias), variables(expanded));
        assert.deepEqual(alias.style, expanded.style);
    }
});


test('visual snake case never rewrites native React style keys', () => {
    const style = { fontSize: 17, overflowY: 'auto', minWidth: 12, strokeWidth: 2 };
    const result = resolve({ style, font_size: 20, min_w: 16 });
    for (const [name, value] of Object.entries(style))
        assert.equal(result.style[name as keyof typeof style], value);
    assert.ok(!Object.hasOwn(result.style, 'font_size'));
    assert.ok(!Object.hasOwn(result.style, 'overflow_y'));
});
