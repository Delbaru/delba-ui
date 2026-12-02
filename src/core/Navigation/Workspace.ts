import { defineNavigation, navigationField, type NavigationId, type NavigationValue, type RegisteredNavigation } from './Definition';
import { NavigationScope, useWorkspaceNavigation, useWorkspaceNavigationSelection } from './Scope';
import { useNavigation } from './useNavigation';
import { NavigationGuardScope, useNavigationGuard, useNavigationAttempt } from './Guard';

/** Registered workspace navigation. Call use() unconditionally in a component; set() belongs in handlers.
 * @example
 * const navigation = ui.navigation('chat').use();
 * await navigation.set({ chatId: room.id });
 */
function workspaceNavigation<Id extends NavigationId>(id: Id) {
    return {
        use: function useRegisteredNavigation() {
            return useWorkspaceNavigation<RegisteredNavigation<Id>>(id);
        },
        useSelection: function useRegisteredNavigationSelection<Selected extends NavigationValue | undefined>(
            select: (state: Readonly<RegisteredNavigation<Id>>) => Selected,
        ) {
            return useWorkspaceNavigationSelection<RegisteredNavigation<Id>, Selected>(id, select);
        },
    };
}

/** Keyboard traversal and workspace routing share a public namespace, with distinct scoped state. */
export const navigation = Object.assign(workspaceNavigation, {
    define: defineNavigation,
    field: navigationField,
    Scope: NavigationScope,
    use: useNavigation,
    guard: { Scope: NavigationGuardScope, use: useNavigationGuard, attempt: { use: useNavigationAttempt } },
});
