'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';

const Active = createContext(true);

/** Suspension preserves owners and drafts. Permission revocation belongs to the Resource owner. */
export function SurfaceScope({ active, inherit = true, children }: { active: boolean; inherit?: boolean; children: ReactNode }) {
    const parent = useContext(Active);
    return <Active.Provider value={active && (!inherit || parent)}>{children}</Active.Provider>;
}

export function useSurfaceActive(): boolean { return useContext(Active); }

/** Apply props to the actual host; portals inherit the same lifecycle through React context. */
export function useSurface() {
    const active = useSurfaceActive();
    return useMemo(() => ({ active, props: {
        hidden: !active,
        inert: !active,
        'aria-hidden': !active || undefined,
    } }), [active]);
}
