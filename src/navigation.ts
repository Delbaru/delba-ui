/** Pure author entry for config-owned declarations. It deliberately imports no React or CSS. */
import * as NavigationContract from './core/Navigation/Definition';
import type {} from '#frontend-generated/Navigation/Registry.generated';

/** Public augmentation owner for config-generated workspace state. */
export interface Registry {}

export namespace frontend {
    export namespace navigation {
        export const define = NavigationContract.defineNavigation;
        export const field = NavigationContract.navigationField;
        export const decode = NavigationContract.decodeNavigationSearch;
        export const encode = NavigationContract.encodeNavigationSearch;
        export const validate = NavigationContract.validateNavigationPatch;

    }
}

export declare namespace frontend.navigation {
    export import Definition = NavigationContract.Definition;
    export import Registration = NavigationContract.Registration;
    export import Field = NavigationContract.Field;
    export import Fields = NavigationContract.Fields;
    export type Registry = import('./navigation').Registry;
    export import Id = NavigationContract.Id;
    export import Value = NavigationContract.Value;
    export import Registered = NavigationContract.Registered;
}
