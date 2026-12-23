import * as Surface from '../core/Surface';

export namespace surface {
    export const Scope = Surface.SurfaceScope;
    export const use = Surface.useSurface;
    export const active = { use: Surface.useSurfaceActive };
    export const visible = { use: Surface.useSurfaceVisible };
}
