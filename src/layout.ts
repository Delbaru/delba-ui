/**
 * Extend this public module with the area names of each authored workspace.
 * The interface carries types only; instances always belong to the closest Layout.Scope.
 * @example
 * declare module '@delba/frontend/layout' {
 *     interface Registry { chat: typeof chatLayout.areas }
 * }
 */
export interface Registry {}

import * as WorkspaceLayout from './core/WorkspaceLayout/Layout';

export namespace frontend {
    export import layout = WorkspaceLayout.layout;
}
