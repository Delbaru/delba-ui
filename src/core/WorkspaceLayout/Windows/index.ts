/** Pure grouped-window mechanics; no domain state, React store or DOM callbacks. */
export type * from './Types';
export { copy, nextId, top, clamp, groupFor, entryVisible, visibleTabs, activeTab, detach, activateInPlace, appendGroup } from './State';
export { layoutRects, clampWindow, type LayoutRects } from './Geometry';
export { dockEntry, floatEntry, resizeColumns, resizeGroups } from './Docking';
export { dropTarget, type TabRect, type WindowDrop } from './DropTarget';
export { nextTab } from './TabNavigation';
