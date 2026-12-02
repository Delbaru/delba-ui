import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePresetProps } from '../../../src/core/Preset/Preset';
import { resolveCanonicalPresetProps, resolveComponentPresetProps } from '../../../src/core/Preset/PresetResolver';
import { compiledPresetEntries, compiledPresetSurfaces, compiledPresetVersion } from '#frontend-generated/Preset/Preset.generated';
import { compiledPresetClass, presetVariableSlot, programSlots, ownsPresetRootClass, presetRootClass, presetStylesRootClass } from '../../../src/core/Preset/PresetPrograms';
import { ownsPresetSurfaceClass, presetSurfaceProgramIds } from '../../../src/core/Preset/SurfacePlan';
import styles from '#frontend-generated/Preset/du.g.module.css';

const component = <P extends object>(input: P, target: 'root' | 'field' = 'root') =>
    resolveComponentPresetProps(input, { target }, styles);
const withoutRoot = <P extends { className: string }>(props: P) => ({ ...props,
    className: props.className.split(' ').filter(name => !ownsPresetRootClass(name)).join(' ') });

test('fully admitted component surfaces retain their existing static delivery', () => {
    const surface = Object.values(compiledPresetSurfaces).flatMap(value => value ?? [])[0]!;
    assert.ok(surface, 'The prepared inventory supplies a real admitted surface');
    const values = (props: Readonly<Record<string, string>>) => Object.fromEntries(
        Object.entries(props).map(([name, raw]) => [name, JSON.parse(raw)[1]]));
    const states = (input: Readonly<Record<string, Readonly<Record<string, string>>>>) =>
        Object.fromEntries(Object.entries(input).map(([state, props]) => [state, values(props)]));
    const input = { preset: { ...values(surface.preset), states: states(surface.presetStates) },
        ...values(surface.instance), states: states(surface.instanceStates) };
    const options = { target: surface.target, nativeOnly: surface.nativeOnly };
    const actual = resolveComponentPresetProps(input, options, styles);
    assert.equal(actual.resource, undefined);
    assert.deepEqual(withoutRoot(actual.props), withoutRoot(resolvePresetProps(input, options)));
    assert.ok(actual.props.className.includes(compiledPresetClass(surface.id, surface.target)));
});

test('unknown values stay inline while equal shapes share a value-independent resource', () => {
    const first = component({ cursor: 'var(--component-first-unknown)',
        states: { hover: { bg: 'var(--component-first-hover)' } } });
    const next = component({ cursor: 'var(--component-second-unknown)',
        states: { hover: { bg: 'var(--component-second-hover)' } } });
    assert.ok(first.resource);
    assert.deepEqual(first.resource, next.resource);
    assert.notDeepEqual(first.props.style, next.props.style);
    assert.ok(!JSON.stringify(first.resource).includes('--component-first'));
    assert.ok(first.props.className.includes(first.resource.surfaces[0]!.className));
    assert.ok(first.resource.surfaces[0]!.fallback.some(slot => slot.tier === 'explicit_hover'));
    assert.ok(!first.props.className.split(' ').some(name => /^duv[RF]/.test(name)));
});

test('a mixed resource retains selected whole and property program semantics', () => {
    const result = component({ preset: { variant: 'body' }, fontWeight: 600, cursor: 'var(--component-mixed-unknown)' });
    const surface = result.resource!.surfaces[0]!;
    assert.ok(surface.programs.length > 0);
    for (const program of surface.programs) assert.deepEqual(program, compiledPresetEntries[program.id]);
    assert.ok(surface.programs.flatMap(program => programSlots(program.anchor, program))
        .some(slot => slot.property === 'font-family'));
    assert.ok(surface.fallback.every(slot => slot.property === 'cursor'));
    assert.deepEqual(presetSurfaceProgramIds(surface.className, 'root'), surface.programs.map(program => program.id));
    assert.ok(!surface.programs.some(program => result.props.className.includes(compiledPresetClass(program.id, 'root'))));
});

test('shape recomposition recovers state and style-only slots without a resource registry', () => {
    const input = { preset: { variant: 'body' }, gap: 8, cursor: 'var(--component-cursor)',
        states: { hover: { bg: 'var(--component-hover)' } } };
    const first = component(input);
    const fresh = { ...first.props, gap: [12, null, 16] };
    const repeated = component(fresh);
    const canonical = resolvePresetProps(fresh);
    const expected = resolvePresetProps({ ...resolvePresetProps(input), gap: [12, null, 16] });
    assert.deepEqual(canonical, expected);
    assert.deepEqual(resolvePresetProps(repeated.props), expected);
    assert.ok(!repeated.props.className.includes(first.resource!.surfaces[0]!.className), 'The replaced shape is removed');
});

test('opposite destinations retain resources and pure delivery expands them to canonical classes', () => {
    const field = component({ fontWeight: 600, cursor: 'var(--component-field-cursor)' }, 'field');
    const root = component({ ...field.props, opacity: 'var(--component-root-opacity)' });
    assert.equal(root.resource!.surfaces.length, 2);
    for (const surface of root.resource!.surfaces) assert.ok(root.props.className.includes(surface.className));
    assert.deepEqual(root.resource!.surfaces.find(surface => surface.target === 'field'), field.resource!.surfaces[0]);
    const pure = resolvePresetProps(root.props);
    assert.ok(!pure.className.split(' ').some(name => ownsPresetSurfaceClass(name, 'root') || ownsPresetSurfaceClass(name, 'field')));
    assert.ok(Object.entries(pure.style).some(([name, value]) => typeof value === 'string' &&
        presetVariableSlot(name, value, 'field')?.property === 'cursor'));
});

test('CSS-wide values retain the canonical non-broadcast policy', () => {
    for (const value of ['inherit', 'initial', 'unset', 'revert', 'revert-layer']) {
        const result = component({ cursor: value });
        const plan = result.resource!.surfaces[0]!;
        assert.deepEqual(plan.fallback.map(slot => slot.band).sort(), ['d', 'm', 't']);
        assert.ok(Object.values(result.props.style).every(entry => entry === value));
    }
});

test('field-only dynamic typography uses its original static fallback and creates no resource', () => {
    const input = { fontSize: 'var(--component-field-font-size)', states: {
        hover: { fontWeight: 'var(--component-field-hover-weight)' },
    } };
    const result = component(input, 'field');
    assert.equal(result.resource, undefined);
    assert.deepEqual(withoutRoot(result.props), withoutRoot(resolvePresetProps(input, { target: 'field' })));
    assert.ok(result.props.className.split(' ').some(name => presetVariableSlot('--' + name, '', 'field')?.property === 'font-size'));
});

test('mixed fields retain canonical program and typography markers while resources own the complete independent remainder', () => {
    const input = { preset: { variant: 'body' }, fontSize: 'var(--component-field-size)', fontWeight: 600,
        cursor: 'var(--component-field-cursor)' };
    const result = component(input, 'field');
    const plan = result.resource!.surfaces[0]!;
    assert.ok(plan.programs.length > 0);
    for (const program of plan.programs)
        assert.ok(result.props.className.includes(compiledPresetClass(program.id, 'field')));
    assert.ok(plan.fallback.some(slot => slot.property === 'font-size'), 'The descriptor keeps the complete original bands before emission filtering');
    const markers = result.props.className.split(' ').flatMap(name => {
        const slot = presetVariableSlot('--' + name, '', 'field');
        return slot ? [slot] : [];
    });
    assert.ok(markers.some(slot => slot.property === 'font-size'));
    assert.ok(!markers.some(slot => slot.property === 'cursor'));
    const canonical = resolvePresetProps(input, { target: 'field' });
    assert.deepEqual(resolvePresetProps(result.props, { target: 'field' }), resolvePresetProps(canonical, { target: 'field' }));
    const root = component({ ...result.props, opacity: 'var(--component-field-root)' });
    assert.deepEqual(root.resource!.surfaces.find(surface => surface.target === 'field'), plan);
    for (const program of plan.programs) assert.ok(root.props.className.includes(compiledPresetClass(program.id, 'field')));
    assert.ok(root.props.className.split(' ').some(name => presetVariableSlot('--' + name, '', 'field')?.property === 'font-size'));
});

test('stale CSS disables admission and unknown native states preserve normalized flags', () => {
    const result = resolveComponentPresetProps({ state: ['custom', 'disabled'], preset: {
        states: { custom: { cursor: 'var(--component-custom)' }, hover: { bg: 'var(--component-native)' } },
    } }, {}, { ui_Preset: 'test-anchor' });
    assert.ok(result.props.className.includes(presetRootClass(compiledPresetVersion, 'surface')));
    assert.ok(String(result.props.state).includes('disabled'));
    assert.equal(result.resource!.surfaces[0]!.programs.length, 0);
    assert.ok(result.resource!.surfaces[0]!.fallback.some(slot => slot.tier === 'hover'));
    assert.ok(result.resource!.surfaces[0]!.fallback.some(slot => slot.property === 'cursor'));
});

test('opaque pure wrappers and component surfaces switch disjoint roots despite distinct CSS module hashes', () => {
    const canonicalStyles = { ...styles, ui_Preset: 'duRootA' };
    const surfaceStyles = { ...styles, ui_Preset: 'dpcRootB' };
    const legacyWrapper = (input: object) => resolveCanonicalPresetProps(input, { target: 'field' }, canonicalStyles);
    const first = legacyWrapper({ w: 'var(--opaque-field-width)', fontWeight: 600, className: 'native-user' });
    assert.ok(first.className.includes(presetRootClass(compiledPresetVersion, 'canonical')));
    const next = resolveComponentPresetProps({ ...first, opacity: 'var(--opaque-root-opacity)' }, {}, surfaceStyles);
    const roots = next.props.className.split(' ').filter(ownsPresetRootClass);
    assert.deepEqual(roots, [presetRootClass(compiledPresetVersion, 'surface')]);
    assert.ok(!next.props.className.includes('duRootA') && !next.props.className.includes('dpcRootB'));
    assert.ok(next.props.className.includes('native-user'));
    const field = next.resource!.surfaces.find(plan => plan.target === 'field')!;
    assert.ok(field.fallback.some(slot => slot.property === 'width'), 'Canonical opposite-target fallback is delivered before dropping its old root');
    assert.ok(next.props.className.includes(field.className));
    const returned = resolveCanonicalPresetProps(next.props, {}, canonicalStyles);
    assert.deepEqual(returned.className.split(' ').filter(ownsPresetRootClass), [presetRootClass(compiledPresetVersion, 'canonical')]);
    assert.ok(!returned.className.split(' ').some(name => ownsPresetSurfaceClass(name, 'root') || ownsPresetSurfaceClass(name, 'field')));
    assert.ok(returned.className.split(' ').some(name => presetVariableSlot('--' + name, '', 'field')?.property === 'width'));
});

test('opposite canonical marker presence survives missing variables as an IACVT declaration', () => {
    const first = resolveCanonicalPresetProps({ h: 'var(--missing-field-height)' }, { target: 'field' }, styles);
    const incoming = { ...first, style: {} };
    const next = resolveComponentPresetProps(incoming, {}, { ...styles, ui_Preset: 'different-module-hash' });
    const field = next.resource!.surfaces.find(plan => plan.target === 'field')!;
    assert.ok(field.fallback.some(slot => slot.property === 'height'));
    assert.ok(!Object.entries(next.props.style).some(([name, value]) => typeof value === 'string' &&
        presetVariableSlot(name, value, 'field')?.property === 'height'));
});

test('stale CSS uses its actual versioned root while preserving admission fencing', () => {
    const version = String(compiledPresetVersion) === '0123456789ab' ? 'abcdefabcdef' : '0123456789ab';
    const stale = { ui_Preset: 'old-module-hash', Fallback_3: 'fallback', ['Version_' + version]: 'proof' };
    assert.equal(presetStylesRootClass(stale, compiledPresetVersion, 'surface'), presetRootClass(version, 'surface'));
    const result = resolveComponentPresetProps({ cursor: 'var(--stale-css-runtime)' }, {}, stale);
    assert.deepEqual(result.props.className.split(' ').filter(ownsPresetRootClass), [presetRootClass(version, 'surface')]);
    assert.equal(result.resource!.surfaces[0]!.programs.length, 0);
    assert.ok(result.resource!.surfaces[0]!.fallback.every(slot => slot.band !== 'a'));
});
