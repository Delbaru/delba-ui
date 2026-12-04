/** React-only entry for lifecycle consumers that do not render library components. */
import { SurfaceScope, useSurface, useSurfaceActive } from './core/Surface';

export namespace frontend {
    export namespace surface {
        export const Scope = SurfaceScope;
        export const use = useSurface;
        export const active = { use: useSurfaceActive };
    }
}
