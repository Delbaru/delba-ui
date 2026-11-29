import type { LayoutArea, LayoutLength, LayoutOptions } from './Types';

export interface LayoutAreaGeometry {
    width: number;
    minWidth: number;
    maxWidth: number;
    active: boolean;
    overlay: boolean;
    grow: number;
}

export interface LayoutGeometry {
    width: number;
    narrow: boolean;
    constrained: boolean;
    fits: boolean;
    areas: Record<string, LayoutAreaGeometry>;
}

export function layoutLength(value: LayoutLength | undefined, fallback: number, narrow: boolean, constrained: boolean): number {
    if (value === undefined) return fallback;
    if (typeof value === 'number') return value;
    if (narrow) return value.narrow ?? value.constrained ?? value.wide;
    return constrained ? value.constrained ?? value.wide : value.wide;
}

function layoutActive(area: LayoutArea, narrow: boolean, constrained: boolean): boolean {
    const value = area.active;
    if (value === undefined) return true;
    if (typeof value === 'boolean') return value;
    if (narrow) return value.narrow ?? value.constrained ?? value.wide;
    return constrained ? value.constrained ?? value.wide : value.wide;
}

const finite = (value: number) => Number.isFinite(value) && value >= 0;

/** Reject malformed author data once, before it can enter geometry or persistence. */
export function assertLayoutOptions(options: LayoutOptions): void {
    const reserved = new Set(['id', 'scope', 'width', 'narrow', 'constrained', 'fits', 'container', 'onKeyDown', 'area', 'close']);
    for (const [name, area] of Object.entries(options.areas)) {
        if (!name || reserved.has(name) || name === '__proto__' || name === 'constructor' || name === 'prototype') {
            throw new Error(`[Layout] Invalid area name: ${name}`);
        }
        for (const key of ['width', 'minWidth', 'maxWidth'] as const) {
            const length = area[key];
            if (length === undefined) continue;
            const values = typeof length === 'number' ? [length] : [length.wide, length.constrained, length.narrow];
            if (values.some(value => value !== undefined && !finite(value))) {
                throw new Error(`[Layout] ${name}.${key} must contain finite nonnegative lengths`);
            }
        }
        if (area.grow !== undefined && !finite(area.grow)) throw new Error(`[Layout] ${name}.grow is invalid`);
        if (area.overlayBelow !== undefined && !finite(area.overlayBelow)) throw new Error(`[Layout] ${name}.overlayBelow is invalid`);
        for (const key of ['priority', 'closePriority'] as const) {
            if (area[key] !== undefined && !Number.isFinite(area[key])) throw new Error(`[Layout] ${name}.${key} is invalid`);
        }
        for (const band of [[false, false], [false, true], [true, true]] as const) {
            const min = layoutLength(area.minWidth, 0, band[0], band[1]);
            const max = layoutLength(area.maxWidth, Number.MAX_SAFE_INTEGER, band[0], band[1]);
            if (max < min) throw new Error(`[Layout] ${name}.maxWidth is smaller than minWidth`);
        }
    }
    for (const width of [options.initialWidth, options.breakpoints?.narrow, options.breakpoints?.constrained]) {
        if (width !== undefined && !finite(width)) throw new Error('[Layout] Container widths must be finite and nonnegative');
    }
    if ((options.breakpoints?.narrow ?? 800) > (options.breakpoints?.constrained ?? 1220)) {
        throw new Error('[Layout] narrow breakpoint must not exceed constrained breakpoint');
    }
}

/** One horizontal layout pass. Overlay widths never reduce the space available to siblings. */
export function measureLayout(options: LayoutOptions, containerWidth: number, preferred: Readonly<Record<string, number>> = {}): LayoutGeometry {
    const width = finite(containerWidth) ? containerWidth : options.initialWidth ?? 1200;
    const narrow = width < (options.breakpoints?.narrow ?? 800);
    const constrained = width < (options.breakpoints?.constrained ?? 1220);
    const areas: Record<string, LayoutAreaGeometry> = Object.create(null);
    const getArea = (name: string): LayoutAreaGeometry => {
        const area = areas[name];
        if (!area) throw new Error(`[Layout] Unknown computed area: ${name}`);
        return area;
    };
    const entries = Object.entries(options.areas);
    for (const [name, area] of entries) {
        const active = layoutActive(area, narrow, constrained);
        const overlay = active && area.overlayBelow !== undefined && width < area.overlayBelow;
        const minWidth = layoutLength(area.minWidth, 0, narrow, constrained);
        const maxWidth = layoutLength(area.maxWidth, Number.MAX_SAFE_INTEGER, narrow, constrained);
        const desired = preferred[name] ?? layoutLength(area.width, minWidth, narrow, constrained);
        const geometry: LayoutAreaGeometry = {
            width: active ? Math.max(minWidth, Math.min(maxWidth, desired)) : 0,
            minWidth,
            maxWidth,
            active,
            overlay,
            grow: area.grow ?? 0,
        };
        areas[name] = geometry;
        if (overlay) {
            geometry.maxWidth = Math.min(maxWidth, width);
            geometry.minWidth = Math.min(minWidth, geometry.maxWidth);
            geometry.width = Math.min(geometry.width, geometry.maxWidth);
        }
    }
    const inline = entries.filter(([name]) => getArea(name).active && !getArea(name).overlay);
    const minimum = inline.reduce((total, [name]) => total + getArea(name).minWidth, 0);
    let excess = inline.reduce((total, [name]) => total + getArea(name).width, 0) - width;
    const shrinkOrder = [...inline].sort((a, b) => (a[1].priority ?? 0) - (b[1].priority ?? 0));
    for (const [name] of shrinkOrder) {
        const geometry = getArea(name);
        const shrink = Math.min(Math.max(0, excess), geometry.width - geometry.minWidth);
        geometry.width -= shrink;
        excess -= shrink;
    }
    let remaining = Math.max(0, width - inline.reduce((total, [name]) => total + getArea(name).width, 0));
    let growing = inline.filter(([name]) => getArea(name).grow > 0 && getArea(name).width < getArea(name).maxWidth);
    while (remaining > 0.001 && growing.length > 0) {
        const totalGrow = growing.reduce((total, [name]) => total + getArea(name).grow, 0);
        const allowance = remaining;
        for (const [name] of growing) {
            const geometry = getArea(name);
            const increase = Math.min(geometry.maxWidth - geometry.width, allowance * geometry.grow / totalGrow);
            geometry.width += increase;
            remaining -= increase;
        }
        growing = growing.filter(([name]) => getArea(name).width < getArea(name).maxWidth);
    }
    for (const [name] of inline) {
        const geometry = getArea(name);
        const otherMinimum = minimum - geometry.minWidth;
        geometry.maxWidth = Math.max(geometry.minWidth, Math.min(geometry.maxWidth, width - otherMinimum));
    }
    return { width, narrow, constrained, fits: minimum <= width, areas };
}

/** Arrow directions follow the physical edge. Shift moves 40 units; Home/End use live bounds. */
export function layoutKeyboardWidth(value: number, key: string, min: number, max: number, edge: NonNullable<LayoutArea['resize']>, shift = false): number | null {
    if (key === 'Home') return min;
    if (key === 'End') return max;
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
    const direction = (key === 'ArrowRight' ? 1 : -1) * (edge === 'right' ? 1 : -1);
    return Math.max(min, Math.min(max, value + direction * (shift ? 40 : 10)));
}

/** Storage is an optional width hint, never an author configuration or an open-state store. */
export function readLayoutPreferences(text: string | null, options: LayoutOptions): Record<string, number> {
    const widths: Record<string, number> = Object.create(null);
    if (!text || text.length > 16384) return widths;
    let input: unknown;
    try {
        input = JSON.parse(text);
    } catch {
        return widths;
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return widths;
    for (const [name, area] of Object.entries(options.areas)) {
        if (!area.remember || !Object.prototype.hasOwnProperty.call(input, name)) continue;
        const value: unknown = (input as Record<string, unknown>)[name];
        if (typeof value === 'number' && finite(value) && value <= 1_000_000) widths[name] = value;
    }
    return widths;
}
