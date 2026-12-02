'use client';

import { useId, useInsertionEffect, useState, type ReactNode } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { PresetStyleOwner } from './core/Preset/PresetStyleOwner';
import { PresetStyleContext } from './core/Preset/PresetStyleContext';

/** The Next adapter owns request-scoped SSR collection and browser lifetime.
 * It renders no layout element and never uses React's persistent style cache. */
export function PresetStyles({ children, nonce }: { children: ReactNode; nonce?: string }) {
    const scope = useId();
    const [owner] = useState(() => new PresetStyleOwner(scope, nonce));
    useServerInsertedHTML(() => <>{owner.flush().map(resource => (
        <style
            key={resource.key}
            nonce={owner.nonce}
            data-ui-preset-resource={resource.key}
            data-ui-preset-identity={resource.identity}
            data-ui-preset-scope={owner.scope}
            dangerouslySetInnerHTML={{ __html: resource.css }}
        />
    ))}</>);
    useInsertionEffect(() => {
        owner.attach(document);
        return () => owner.dispose();
    }, [owner]);
    return <PresetStyleContext value={owner}>{children}</PresetStyleContext>;
}
