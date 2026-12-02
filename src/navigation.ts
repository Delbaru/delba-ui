/** Pure author entry for config-owned declarations. It deliberately imports no React or CSS. */
import { defineNavigation, navigationField } from './core/Navigation/Definition';
import type {} from '#frontend-generated/Navigation/Registry.generated';

export const ui = {
    navigation: { define: defineNavigation, field: navigationField },
};

export {
    defineNavigation,
    navigationField,
    decodeNavigationSearch,
    encodeNavigationSearch,
    validateNavigationPatch,
} from './core/Navigation/Definition';
export type {
    NavigationTransition,
    NavigationInstance,
    NavigationOutcome,
    WorkspaceNavigationOptions,
    NavigationRoute,
    NavigationStorage,
} from './core/Navigation/Store';
export type {
    NavigationDefinition,
    NavigationRegistration,
    NavigationField,
    NavigationFields,
    NavigationRegistry,
    NavigationId,
    NavigationValue,
    RegisteredNavigation,
} from './core/Navigation/Definition';
