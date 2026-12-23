/** Pure author entry for config-owned declarations. It deliberately imports no React or CSS. */
import * as NavigationContract from './core/Navigation/Definition';
import * as NavigationTypes from './core/Navigation/DefinitionValidation';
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
    export import Definition = NavigationTypes.Definition;
    export import Registration = NavigationTypes.Registration;
    export import Field = NavigationTypes.Field;
    export import Fields = NavigationTypes.Fields;
    export type Registry = import('./navigation').Registry;
    export import Id = NavigationTypes.Id;
    export import Value = NavigationTypes.Value;
    export import Registered = NavigationTypes.Registered;
}
