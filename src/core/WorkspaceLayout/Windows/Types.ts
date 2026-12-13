/** Structural window geometry; the host retains domain identity and admission. */
export type LateralSide = 'left' | 'right';
export type Side = LateralSide | 'center';
export type Mode = Side | 'floating';
export type Rect = { x: number; y: number; width: number; height: number };
export type WindowGeometry = Rect & { mode: Mode };

export interface WindowEntry {
    id: string;
    geometry: WindowGeometry;
    closed?: boolean;
    suspended?: boolean;
    z: number;
}

export interface WindowGroup {
    id: string;
    side: Side;
    tabs: string[];
    active: string;
    weight: number;
}

export interface WindowLayout {
    classic?: boolean;
    entries: WindowEntry[];
    groups: WindowGroup[];
    widths: Record<LateralSide, number>;
    active: string;
    serial: number;
}

export type DropTarget = {
    side: Side;
    groupId?: string;
    mode: 'tab' | 'before' | 'after';
    beforeId?: string;
};

export type WindowMetrics = Readonly<{
    divider: number;
    headerHeight: number;
    minFloatingWidth: number;
    minFloatingHeight: number;
    classicMaxWidth: number;
    classicFallbackWidth: number;
    contentMinWidth: number;
    classicContentFraction: number;
    splitContentFraction: number;
    edgeHitWidth: number;
    tabMarkerInset: number;
    tabMarkerWidth: number;
    minColumnWidth: number;
    minGroupFraction: number;
}>;
