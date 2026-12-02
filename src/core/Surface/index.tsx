'use client';

import { createContext, use, useContext, useMemo, type ReactNode } from 'react';

const Surface = createContext({ active: true, visible: true });

/** Suspension preserves owners and drafts. Permission revocation belongs to the Resource owner. */
export function SurfaceScope({ active, visible = active, inherit = true, children }: {
    active: boolean;
    visible?: boolean;
    inherit?: boolean;
    children: ReactNode;
}) {
    const parent = useContext(Surface);
    const actualVisibility = visible && (!inherit || parent.visible);
    const actualActivity = active && actualVisibility && (!inherit || parent.active);
    const value = useMemo(() => ({ active: actualActivity, visible: actualVisibility }), [actualActivity, actualVisibility]);
    return <Surface.Provider value={value}>{children}</Surface.Provider>;
}

/** Unconfigured mechanisms must not subscribe every host to surface changes.
 * React use(Context) supports admitting the subscription on a later render. */
export function useSurfaceActive(enabled = true): boolean { return enabled ? use(Surface).active : true; }
export function useSurfaceVisible(): boolean { return useContext(Surface).visible; }

/** Apply props to the actual host; portals inherit the same lifecycle through React context. */
export function useSurface() {
    const active = useSurfaceActive();
    return useMemo(() => ({ active, props: {
        hidden: !active,
        inert: !active,
        'aria-hidden': !active || undefined,
    } }), [active]);
}
