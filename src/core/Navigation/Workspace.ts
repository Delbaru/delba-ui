import { defineNavigation, navigationField, type Id, type Value, type Registered } from './Definition';
import { NavigationScope, useWorkspaceNavigation, useWorkspaceNavigationSelection } from './Scope';
import { useNavigation } from './useNavigation';
import { navigation as clientNavigation } from '../../client/Frontend';
import * as DefinitionContract from './DefinitionValidation';
import * as NavigationContract from './Navigation';
import * as ScopeContract from './Scope';
import * as StoreContract from './Store';

/** Registered workspace navigation. Call use() unconditionally in a component; set() belongs in handlers.
 * @example
 * const navigation = frontend.navigation('chat').use();
 * await navigation.set({ chatId: room.id });
 */
export function navigation<NavigationId extends Id>(id: NavigationId) {
    return {
        use: function useRegisteredNavigation() {
            return useWorkspaceNavigation<Registered<NavigationId>>(id);
        },
        useSelection: function useRegisteredNavigationSelection<Selected extends Value | undefined>(
            select: (state: Readonly<Registered<NavigationId>>) => Selected,
        ) {
            return useWorkspaceNavigationSelection<Registered<NavigationId>, Selected>(id, select);
        },
    };
}

/** Keyboard traversal and workspace routing share a public namespace, with distinct scoped state. */
export namespace navigation {
    export const define = defineNavigation;
    export const field = navigationField;
    export const Scope = NavigationScope;
    export const use = useNavigation;
    export const guard = clientNavigation.guard;

}

export declare namespace navigation {
    export import Options = NavigationContract.Options;
    export import Props = ScopeContract.Props;
    export import Controller = ScopeContract.Controller;
    export import Definition = DefinitionContract.Definition;
    export import Registration = DefinitionContract.Registration;
    export import Field = DefinitionContract.Field;
    export import Fields = DefinitionContract.Fields;
    export type Registry = import('../../navigation').Registry;
    export import Id = DefinitionContract.Id;
    export import Value = DefinitionContract.Value;
    export import Registered = DefinitionContract.Registered;
    export import Instance = StoreContract.Instance;
    export import Outcome = StoreContract.Outcome;
    export import Transition = StoreContract.Transition;
    export import Route = StoreContract.Route;
    export import Storage = StoreContract.Storage;
    export import HostOptions = StoreContract.HostOptions;
}
