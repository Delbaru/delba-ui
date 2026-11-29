/**
 * Extend this public module with the area names of each authored workspace.
 * The interface carries types only; instances always belong to the closest Layout.Scope.
 * @example
 * declare module '@delba/frontend/layout' {
 *     interface LayoutRegistry { chat: typeof chatLayout.areas }
 * }
 */
export interface LayoutRegistry {}

export { layout, LayoutScope } from './core/WorkspaceLayout/Layout';
export type { LayoutBinding } from './core/WorkspaceLayout/Layout';
export type {
    LayoutActive,
    LayoutArea,
    LayoutAreaController,
    LayoutAreas,
    LayoutController,
    LayoutLength,
    LayoutOptions,
    LayoutResizeBinding,
    LayoutRootController,
    LayoutScopeProps,
    LayoutStorage,
} from './core/WorkspaceLayout/Types';
