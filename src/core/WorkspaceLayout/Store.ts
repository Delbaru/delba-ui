import type { KeyboardEvent, PointerEvent } from 'react';
import { beginPointerGesture, type PointerGestureSession } from '../base/pointer-gesture';
import { SCALE } from '#frontend-generated/scale';
import type { UiScale } from '../base/scale';
import { assertLayoutOptions, layoutKeyboardWidth, measureLayout, readLayoutPreferences } from './Geometry';
import type { LayoutAreaController, LayoutController, LayoutOptions, LayoutStorage } from './Types';

type AreaActions = Pick<LayoutAreaController, 'setWidth' | 'close'> & {
    pointerDown: (event: PointerEvent<HTMLElement>) => void;
    keyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

const emptyOptions: LayoutOptions = { areas: {} };

/** Per-host controller. It never stores visibility, server data or a global instance registry. */
export class LayoutStore {
    readonly id: string;
    readonly scope: string;
    readonly storageKey: string;
    private options: LayoutOptions;
    private width: number;
    private preferred: Record<string, number> = Object.create(null);
    private snapshot: LayoutController;
    private serverSnapshot: LayoutController;
    private initialized: boolean;
    private readonly listeners = new Set<() => void>();
    private readonly actions = new Map<string, AreaActions>();
    private storage: LayoutStorage | null = null;
    private gesture: PointerGestureSession | null = null;
    private observer: ResizeObserver | null = null;
    private element: HTMLElement | null = null;
    private resumeElement: HTMLElement | null = null;
    private releaseViewport: (() => void) | null = null;
    private unitScale = 1;
    private disposed = false;
    private closeRevision = 0;
    private pendingFocus: { name: string; revision: number } | null = null;

    constructor(id: string, scope: string, session: string, options: LayoutOptions = emptyOptions, preferenceScope?: string) {
        if (!id || !scope) throw new Error('[Layout] id and stable workspace scope are required');
        assertLayoutOptions(options);
        this.id = id;
        this.scope = scope;
        this.storageKey = `delba.layout:${JSON.stringify([id, scope, preferenceScope ?? session])}`;
        this.options = options;
        this.initialized = options !== emptyOptions;
        this.width = options.initialWidth ?? 1200;
        this.snapshot = this.createSnapshot();
        this.serverSnapshot = this.snapshot;
    }

    getOptions = () => this.options;
    isInitialized = () => this.initialized;
    getSnapshot = () => this.snapshot;
    getServerSnapshot = () => this.serverSnapshot;
    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    /** Pure first-render initialization when the host declares through use(config), before subscribers exist. */
    initialize(options: LayoutOptions): void {
        if (this.initialized) return;
        assertLayoutOptions(options);
        this.initialized = true;
        this.options = options;
        this.width = options.initialWidth ?? 1200;
        this.snapshot = this.createSnapshot();
        this.serverSnapshot = this.snapshot;
    }

    configure(options: LayoutOptions): void {
        if (this.disposed) return;
        assertLayoutOptions(options);
        this.initialized = true;
        const previous = this.options;
        const before = this.snapshot;
        const next = measureLayout(options, this.width, this.preferred);
        this.options = options;
        if (this.gesture && Object.keys(previous.areas).some(name =>
            before.area(name).active && next.areas[name]?.active !== true)) {
            this.gesture.cancel();
        }
        // The owner's focusReturn declaration also covers accepted navigation
        // changes which close an area without calling layout.close(). Viewport
        // measurement alone never invokes this policy.
        const closed = Object.entries(previous.areas)
            .filter(([name, area]) => area.focusReturn && before.area(name).active && next.areas[name]?.active === false)
            .sort((a, b) => (b[1].closePriority ?? 0) - (a[1].closePriority ?? 0));
        const focus = closed[0];
        if (focus) {
            if (closed.some(([name]) => name === this.pendingFocus?.name)) this.pendingFocus = null;
            const target = focus[1].focusReturn?.();
            if (target?.isConnected) target.focus({ preventScroll: true });
        }
        this.publish();
    }

    /** Called after mount only; denied storage and malformed preferences cannot break the workspace. */
    restore(storage: LayoutStorage | null): void {
        this.storage = storage;
        if (!storage || this.disposed) return;
        try {
            this.preferred = readLayoutPreferences(storage.getItem(this.storageKey), this.options);
            this.publish();
        } catch {
            // Storage is optional; geometry remains available.
        }
    }

    setContainerWidth(width: number, unitScale = 1): void {
        if (this.disposed || !Number.isFinite(width) || width < 0) return;
        this.unitScale = Number.isFinite(unitScale) && unitScale > 0 ? unitScale : 1;
        this.width = width / this.unitScale;
        this.publish();
    }

    /** An actual host owns the ref. Ref replacement releases the previous observer and gesture. */
    attach = (element: HTMLElement | null): void => {
        // React may replay ref setup before the effect that resumes this store.
        // Retain the pending host without claiming an active observer binding.
        if (this.disposed) {
            this.resumeElement = element;
            return;
        }
        if (element === this.element) return;
        this.releaseElement();
        this.element = element;
        if (!element) return;
        const view = element.ownerDocument.defaultView;
        const measure = () => {
            if (this.element === element && !this.disposed) this.setContainerWidth(element.clientWidth, this.readUnitScale(element));
        };
        measure();
        const Observer = view?.ResizeObserver;
        if (Observer) {
            this.observer = new Observer(measure);
            this.observer.observe(element);
        }
        view?.addEventListener('resize', measure);
        this.releaseViewport = () => view?.removeEventListener('resize', measure);
    };

    setWidth(name: string, width: number, persist = true): void {
        const area = this.snapshot.area(name);
        if (this.disposed || !area.active || !Number.isFinite(width)) return;
        this.preferred[name] = Math.round(Math.max(area.minWidth, Math.min(area.maxWidth, width)));
        this.publish();
        if (persist) this.persist();
    }

    close = async (name: string): Promise<void> => {
        const area = this.options.areas[name];
        if (this.disposed || !area || !this.snapshot.area(name).active || !area.onClose) return;
        const revision = ++this.closeRevision;
        this.pendingFocus = { name, revision };
        try {
            const result = await area.onClose();
            if (result === false && this.pendingFocus?.revision === revision) this.pendingFocus = null;
        } catch (error) {
            if (this.pendingFocus?.revision === revision) this.pendingFocus = null;
            throw error;
        }
        // A cancelled guard leaves active unchanged. Never move focus on a mere command completion.
        if (this.pendingFocus?.revision === revision && this.options.areas[name] && !this.snapshot.area(name).active) {
            this.pendingFocus = null;
            const target = area.focusReturn?.();
            if (target?.isConnected) target.focus({ preventScroll: true });
        }
    };

    onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
        if (event.defaultPrevented || event.isPropagationStopped() || event.nativeEvent.isComposing || event.key !== 'Escape') return;
        const target = Object.entries(this.options.areas)
            .filter(([name, area]) => this.snapshot.area(name).active && area.onClose)
            .sort((a, b) => (b[1].closePriority ?? 0) - (a[1].closePriority ?? 0))[0];
        if (!target) return;
        event.preventDefault();
        void this.close(target[0]).catch(() => {
            // The owner keeps its draft/error state; an event handler must not reject globally.
        });
    };

    dispose(): void {
        this.disposed = true;
        this.pendingFocus = null;
        ++this.closeRevision;
        this.resumeElement = this.element;
        this.releaseElement();
        this.storage = null;
    }

    /** Effect cleanup may be replayed by StrictMode without discarding the scope's React state. */
    resume(): void {
        this.disposed = false;
        const element = this.resumeElement;
        this.resumeElement = null;
        if (element?.isConnected) this.attach(element);
    }

    private readUnitScale(element: HTMLElement): number {
        if (this.options.unit === 'px') return 1;
        const view = element.ownerDocument.defaultView;
        const value = view?.getComputedStyle(element).getPropertyValue('--rpx').trim();
        if (value && /^\d*\.?\d+px$/.test(value)) return Number.parseFloat(value) || 1;
        // Custom properties retain calc() text. Use the same generated scale as Flex, not parseFloat(calc()).
        if (!view || !value) return 1;
        const viewport = view.innerWidth;
        const scale: UiScale = SCALE;
        const band = viewport >= scale.desktop.minWidth
            ? scale.desktop
            : viewport >= scale.tablet.minWidth ? scale.tablet : scale.mobile;
        if (band.scale === 'fixed') return 1;
        const scaledViewport = viewport >= scale.desktop.minWidth ? Math.min(viewport, scale.desktop.scaleLimit) : viewport;
        return scaledViewport / band.designWidth;
    }

    private getActions(name: string): AreaActions {
        const existing = this.actions.get(name);
        if (existing) return existing;
        const actions: AreaActions = {
            setWidth: width => this.setWidth(name, width),
            close: () => this.close(name),
            pointerDown: event => {
                const area = this.snapshot.area(name);
                const edge = this.options.areas[name]?.resize;
                if (this.disposed || event.defaultPrevented || event.button !== 0 || event.isPrimary === false || !edge || !area.active) return;
                event.preventDefault();
                event.currentTarget.focus();
                this.gesture?.cancel();
                const before = this.preferred[name];
                const startX = event.clientX;
                const startWidth = area.width;
                const scale = this.unitScale;
                this.gesture = beginPointerGesture(event, {
                    preventSelection: true,
                    onMove: pointer => this.setWidth(name, startWidth + (pointer.clientX - startX) * (edge === 'left' ? -1 : 1) / scale, false),
                    onFinish: result => {
                        this.gesture = null;
                        if (result.reason === 'up') this.persist();
                        else {
                            if (before === undefined) delete this.preferred[name];
                            else this.preferred[name] = before;
                            this.publish();
                        }
                    },
                });
            },
            keyDown: event => {
                const area = this.snapshot.area(name);
                const edge = this.options.areas[name]?.resize;
                if (this.disposed || event.defaultPrevented || event.nativeEvent.isComposing || !edge || !area.active) return;
                const next = layoutKeyboardWidth(area.width, event.key, area.minWidth, area.maxWidth, edge, event.shiftKey);
                if (next === null) return;
                event.preventDefault();
                this.setWidth(name, next);
            },
        };
        this.actions.set(name, actions);
        return actions;
    }

    private createSnapshot(): LayoutController {
        const geometry = measureLayout(this.options, this.width, this.preferred);
        const areaControllers: Record<string, LayoutAreaController> = Object.create(null);
        for (const [name, area] of Object.entries(geometry.areas)) {
            const actions = this.getActions(name);
            areaControllers[name] = {
                ...area,
                setWidth: actions.setWidth,
                close: actions.close,
                resize: this.options.areas[name]?.resize ? {
                    role: 'separator',
                    tabIndex: area.active ? 0 : -1,
                    'aria-orientation': 'vertical',
                    'aria-valuenow': Math.round(area.width),
                    'aria-valuemin': area.minWidth,
                    'aria-valuemax': Math.round(area.maxWidth),
                    onPointerDown: actions.pointerDown,
                    onKeyDown: actions.keyDown,
                } : undefined,
            };
        }
        return {
            ...areaControllers,
            id: this.id,
            scope: this.scope,
            width: geometry.width,
            narrow: geometry.narrow,
            constrained: geometry.constrained,
            fits: geometry.fits,
            container: this.attach,
            onKeyDown: this.onKeyDown,
            area: (name: string) => {
                const area = areaControllers[name];
                if (!area) throw new Error(`[Layout:${this.id}] Unknown area: ${name}`);
                return area;
            },
            close: this.close,
        } as unknown as LayoutController;
    }

    private publish(): void {
        if (this.disposed) return;
        const next = this.createSnapshot();
        const previous = this.snapshot;
        const names = Object.keys(this.options.areas);
        const unchanged = next.width === previous.width && next.narrow === previous.narrow &&
            next.constrained === previous.constrained && next.fits === previous.fits &&
            names.length === Object.keys(previous).filter(name => this.actions.has(name)).length &&
            names.every(name => {
                const a = next[name] as LayoutAreaController;
                const b = previous[name] as LayoutAreaController | undefined;
                return b && a.width === b.width && a.minWidth === b.minWidth && a.maxWidth === b.maxWidth &&
                    a.active === b.active && a.overlay === b.overlay && a.grow === b.grow && Boolean(a.resize) === Boolean(b.resize);
            });
        if (unchanged) return;
        this.snapshot = next;
        for (const listener of this.listeners) listener();
    }

    private persist(): void {
        if (!this.storage || this.disposed) return;
        const widths: Record<string, number> = Object.create(null);
        for (const [name, area] of Object.entries(this.options.areas)) {
            if (area.remember && this.preferred[name] !== undefined) widths[name] = this.preferred[name];
        }
        try {
            this.storage.setItem(this.storageKey, JSON.stringify(widths));
        } catch {
            // Quota and privacy settings do not affect the active layout.
        }
    }

    private releaseElement(): void {
        this.gesture?.cancel();
        this.gesture = null;
        this.observer?.disconnect();
        this.observer = null;
        this.releaseViewport?.();
        this.releaseViewport = null;
        this.element = null;
    }
}
