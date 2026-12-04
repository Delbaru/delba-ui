'use client';

import { createContext, use, useContext, useInsertionEffect, useMemo, useState, type ReactNode } from 'react';
import { createSurfaceAdmission, SurfaceAdmission } from './Admission';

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
    const [admission] = useState(createSurfaceAdmission);
    // Admission changes only in a committed tree, before descendant layout effects
    // can invoke commands. This phase only writes private state, never React updates.
    useInsertionEffect(() => {
        admission.commit(actualActivity);
        return () => admission.retire();
    }, [admission, actualActivity]);
    return <Surface.Provider value={value}>
        <SurfaceAdmission.Provider value={admission}>{children}</SurfaceAdmission.Provider>
    </Surface.Provider>;
}

/** Unconfigured mechanisms must not subscribe every host to surface changes.
 * React use(Context) supports admitting the subscription on a later render. */
export function useSurfaceActive(enabled = true): boolean { return enabled ? use(Surface).active : true; }
export function useSurfaceVisible(): boolean { return useContext(Surface).visible; }

/** Apply props to the actual host; portals inherit the same lifecycle through React context. */
export function useSurface() {
    const { active, visible } = useContext(Surface);
    return useMemo(() => ({ active, visible, props: {
        hidden: !visible,
        inert: !active,
        'aria-hidden': !active || undefined,
    } }), [active, visible]);
}
