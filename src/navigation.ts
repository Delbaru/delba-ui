/** Pure author entry for config-owned declarations. It deliberately imports no React or CSS. */
import * as NavigationContract from './core/Navigation/Definition';
import type {} from './core/Navigation/Registry.generated';

export namespace frontend {
    export namespace navigation {
        export const define = NavigationContract.defineNavigation;
        export const field = NavigationContract.navigationField;
        export const decode = NavigationContract.decodeNavigationSearch;
        export const encode = NavigationContract.encodeNavigationSearch;
        export const validate = NavigationContract.validateNavigationPatch;

    }
}

export type { Registry } from './core/Navigation/Definition';

export declare namespace frontend.navigation {
    export import Definition = NavigationContract.Definition;
    export import Registration = NavigationContract.Registration;
    export import Field = NavigationContract.Field;
    export import Fields = NavigationContract.Fields;
    export import Registry = NavigationContract.Registry;
    export import Id = NavigationContract.Id;
    export import Value = NavigationContract.Value;
    export import Registered = NavigationContract.Registered;
}
