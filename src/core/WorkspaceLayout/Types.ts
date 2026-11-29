import type { KeyboardEventHandler, PointerEventHandler, ReactNode, RefCallback } from 'react';

/** Container bands, in the same units as the authored widths. */
export type LayoutLength = number | {
    readonly wide: number;
    readonly constrained?: number;
    readonly narrow?: number;
};

/** Visibility remains controlled by the owner; bands only choose which supplied value applies. */
export type LayoutActive = boolean | {
    readonly wide: boolean;
    readonly constrained?: boolean;
    readonly narrow?: boolean;
};

/** Geometry only. The owner supplies accepted visibility and guarded close commands. */
export interface LayoutArea {
    readonly width?: LayoutLength;
    readonly minWidth?: LayoutLength;
    readonly maxWidth?: LayoutLength;
    readonly grow?: number;
    readonly active?: LayoutActive;
    readonly resize?: 'left' | 'right';
    readonly remember?: boolean;
    /** Below this container width the area overlays siblings instead of reserving space. */
    readonly overlayBelow?: number;
    /** Lower priorities surrender optional width first. Minimum widths are preserved. */
    readonly priority?: number;
    /** Higher priorities receive Escape first. No close command means Escape ignores the area. */
    readonly closePriority?: number;
    /** Returning false explicitly cancels the close/focus request; open state remains controlled either way. */
    readonly onClose?: () => boolean | void | Promise<boolean | void>;
    /** Explicit return-focus policy for an accepted controlled active:true → false transition. */
    readonly focusReturn?: () => HTMLElement | null;
}

export type LayoutAreas = Readonly<Record<string, LayoutArea>>;

export interface LayoutOptions<Areas extends LayoutAreas = LayoutAreas> {
    readonly areas: Areas;
    readonly breakpoints?: { readonly narrow?: number; readonly constrained?: number };
    /** Deterministic server/hydration width before the container is measured. Default: 1200. */
    readonly initialWidth?: number;
    /** Numeric Flex widths are RPX by default. Choose px for a native CSS-pixel host. */
    readonly unit?: 'rpx' | 'px';
}

export interface LayoutResizeBinding {
    readonly role: 'separator';
    readonly tabIndex: number;
    readonly 'aria-orientation': 'vertical';
    readonly 'aria-valuenow': number;
    readonly 'aria-valuemin': number;
    readonly 'aria-valuemax': number;
    readonly onPointerDown: PointerEventHandler<HTMLElement>;
    readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
}

export interface LayoutAreaController {
    readonly width: number;
    readonly minWidth: number;
    readonly maxWidth: number;
    readonly active: boolean;
    readonly overlay: boolean;
    readonly grow: number;
    /** Bounded by the current container and sibling minimums. Invalid values are ignored. */
    readonly setWidth: (width: number) => void;
    /** Provide your own accessible label on the rendered separator. */
    readonly resize: LayoutResizeBinding | undefined;
    readonly close: () => Promise<void>;
}

export interface LayoutRootController<Areas extends LayoutAreas> {
    readonly id: string;
    readonly scope: string;
    readonly width: number;
    readonly narrow: boolean;
    readonly constrained: boolean;
    /** False means the host must allow overflow or choose an explicit overlay policy. */
    readonly fits: boolean;
    readonly container: RefCallback<HTMLElement>;
    readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
    readonly area: <Name extends Extract<keyof Areas, string>>(name: Name) => LayoutAreaController;
    readonly close: <Name extends Extract<keyof Areas, string>>(name: Name) => Promise<void>;
}

export type LayoutController<Areas extends LayoutAreas = LayoutAreas> = LayoutRootController<Areas> & {
    readonly [Name in keyof Areas]: LayoutAreaController;
};

export type { LayoutRegistry } from '../../layout';

export interface LayoutScopeProps<Areas extends LayoutAreas = LayoutAreas> {
    readonly id: string;
    /** A stable workspace/window id, independent of the currently selected object. */
    readonly scope: string;
    /** Session/effective-viewer generation. Changing it creates a fresh controller. */
    readonly session: string;
    /** Stable effective actor identity for width persistence across reloads; never a session token. */
    readonly preferenceScope?: string;
    readonly config?: LayoutOptions<Areas>;
    readonly children: ReactNode;
}

export interface LayoutStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
