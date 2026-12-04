'use client';

import { useContext, useInsertionEffect, useMemo } from 'react';
import type { Options } from './Preset.types';
import type { ComponentStateValue } from '../component-state';
import { presetStylesRootClass } from './PresetPrograms';
import { compiledPresetVersion } from '#frontend-generated/Preset/Preset.generated';
import { resolveCanonicalPresetProps, resolveComponentPresetProps } from './PresetResolver';
import { PresetStyleContext } from './PresetStyleContext';
import styles, { componentPresetDelivery } from '#frontend-generated/Preset/ComponentStyles.generated';

/** Components and the public pure facade share the same planner/executor. */
export function usePresetProps<P extends object>(
    input: P,
    options: Options = {},
    derivedState?: ComponentStateValue,
) {
    const owner = useContext(PresetStyleContext);
    const resolution = componentPresetDelivery === 'surface'
        ? resolveComponentPresetProps(input, options, styles, derivedState)
        : { props: resolveCanonicalPresetProps(input, options, styles, derivedState), resource: undefined };
    if (componentPresetDelivery === 'surface' && !owner) {
        throw new Error('Surface Preset delivery requires PresetStyles from @delba/frontend/next-styles at the application root');
    }
    const resource = resolution.resource;
    const rootClass = presetStylesRootClass(styles, compiledPresetVersion, componentPresetDelivery);
    const identity = resource?.surfaces.map(plan => plan.identity).join('\u001f') ?? '';
    const prepared = useMemo(() => owner?.prepare(resource, rootClass) ?? [], [owner, rootClass, identity]);
    useInsertionEffect(() => {
        if (!owner || !prepared.length) return;
        return owner.acquire(prepared, document);
    }, [owner, prepared]);
    return resolution.props;
}
