import type { PresetSurfaceResource } from './SurfacePlan';
import { emitPresetSurface, escapePresetCssIdentifier } from './PresetSurfaceCss';

export type PresetStyleResource = Readonly<{ key: string; identity: string; css: string }>;
type ClientEntry = PresetStyleResource & { count: number; node: HTMLStyleElement; server: boolean };

/** Request-local on the server, scope-local in the browser. React's persistent
 * hoisted-resource cache is deliberately not involved in this lifetime. */
export class PresetStyleOwner {
    private readonly serverResources = new Map<string, PresetStyleResource>();
    private readonly flushed = new Set<string>();
    private readonly clientResources = new Map<string, ClientEntry>();
    private document?: Document;

    constructor(readonly scope: string, readonly nonce?: string) {}

    prepare(resource: PresetSurfaceResource | undefined, rootClass: string): readonly PresetStyleResource[] {
        return (resource?.surfaces ?? []).map(plan => {
            const key = plan.className + '@' + rootClass;
            const cached = this.serverResources.get(key) ?? this.clientResources.get(key);
            if (cached) {
                if (cached.identity !== plan.identity) throw new Error('Preset surface identity collision');
                return cached;
            }
            // Admitted author literals can contain SVG/data URLs. Escape the
            // HTML raw-text terminator while retaining CSS slash semantics.
            const css = emitPresetSurface(plan, rootClass).replace(/<\/style/gi, '<\\/style');
            const rendered = { key, identity: plan.identity, css };
            // Abandoned client renders never enter the committed resource map.
            if (typeof document === 'undefined') this.serverResources.set(key, rendered);
            return rendered;
        });
    }

    flush(): readonly PresetStyleResource[] {
        const pending = [...this.serverResources.values()].filter(resource => !this.flushed.has(resource.key));
        for (const resource of pending) this.flushed.add(resource.key);
        return pending;
    }

    attach(document: Document): void {
        if (this.document && this.document !== document) throw new Error('Preset style scope cannot move between documents');
        this.document = document;
    }

    acquire(resources: readonly PresetStyleResource[], document: Document): () => void {
        this.attach(document);
        const acquired: ClientEntry[] = [];
        for (const resource of resources) {
            let entry = this.clientResources.get(resource.key);
            if (entry && (entry.identity !== resource.identity || entry.css !== resource.css)) {
                throw new Error('Preset stylesheet collision');
            }
            // Adopt only this shape. Repeated consumers do not read every
            // stylesheet's full CSS text; late streamed nodes are still found.
            const selector = 'style[data-ui-preset-scope="' + escapePresetCssIdentifier(this.scope) +
                '"][data-ui-preset-resource="' + escapePresetCssIdentifier(resource.key) + '"]';
            for (const node of document.querySelectorAll<HTMLStyleElement>(selector)) {
                if (entry?.node === node) continue;
                if (node.getAttribute('data-ui-preset-identity') !== resource.identity || node.textContent !== resource.css)
                    throw new Error('Preset stylesheet collision');
                if (entry) {
                    node.remove();
                    entry.server = true;
                } else {
                    entry = { ...resource, node, count: 0, server: true };
                    this.clientResources.set(resource.key, entry);
                }
            }
            if (!entry) {
                const node = document.createElement('style');
                node.setAttribute('data-ui-preset-resource', resource.key);
                node.setAttribute('data-ui-preset-identity', resource.identity);
                node.setAttribute('data-ui-preset-scope', this.scope);
                if (this.nonce) node.nonce = this.nonce;
                node.textContent = resource.css;
                document.head.appendChild(node);
                entry = { ...resource, node, count: 0, server: false };
                this.clientResources.set(resource.key, entry);
            }
            entry.count++;
            acquired.push(entry);
        }
        return () => {
            for (const entry of acquired) entry.count--;
            // A same-commit remount can reuse the entry without a CSS gap.
            queueMicrotask(() => {
                for (const entry of acquired) {
                    // SSR resources may belong to a pending hydration boundary.
                    if (entry.count || entry.server || this.clientResources.get(entry.key) !== entry) continue;
                    entry.node.remove();
                    this.clientResources.delete(entry.key);
                }
            });
        };
    }

    dispose(): void {
        for (const entry of this.clientResources.values()) entry.node.remove();
        // A later streamed boundary may not have hydrated/acquired its resources.
        for (const node of this.document?.querySelectorAll('style[data-ui-preset-resource]') ?? []) {
            if (node.getAttribute('data-ui-preset-scope') === this.scope) node.remove();
        }
        this.clientResources.clear();
        this.serverResources.clear();
        this.flushed.clear();
        this.document = undefined;
    }
}
