import { createContext, useContext } from 'react';

/** Private command capability of the existing Surface owner, without a render subscription. */
export function createSurfaceAdmission() {
    let active = false;
    let alive = false;
    return {
        isActive: () => alive && active,
        commit(value: boolean) { active = value; alive = true; },
        retire() { alive = false; },
    };
}

export const SurfaceAdmission = createContext<Pick<ReturnType<typeof createSurfaceAdmission>, 'isActive'>>({
    isActive: () => true,
});

export function useSurfaceAdmission() { return useContext(SurfaceAdmission); }
