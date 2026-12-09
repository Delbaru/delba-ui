import fs from 'node:fs';
import path from 'node:path';

/** The source scanner and theme renderer share the numeric RPX rule. */
export const SPACING_STEP_RPX = 4;
export const isSpacingValue = (value: number): boolean =>
    Number.isSafeInteger(value) && value >= 0 && value % SPACING_STEP_RPX === 0;

type SpacingFile = { mtime: number; ctime: number; size: number; values: readonly number[] };
type SpacingCache = Map<string, SpacingFile>;

export function collectSpacingValues(sourceRoots: readonly string[], settings?: unknown, cache?: SpacingCache): number[] {
    const values = new Set<number>();
    const alive = new Set<string>();
    const collect = (source: string, target = values) => {
        for (const match of source.matchAll(/\bvar\(\s*--s-(\d+)(?=[\s,)])/g)) {
            const value = Number(match[1]);
            if (!isSpacingValue(value) || String(value) !== match[1]) {
                throw new Error(`Spacing token --s-${match[1]} must be a multiple of four RPX`);
            }
            target.add(value);
        }
    };
    const visit = (directory: string) => {
        if (!fs.existsSync(directory)) return;
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            if (entry.isSymbolicLink() || ['node_modules', '.git', 'generated', '.delba', '.verification', 'dist', 'public'].includes(entry.name) || entry.name.startsWith('.next')) continue;
            const file = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                visit(file);
                continue;
            }
            if (!/\.(css|scss|ts|tsx)$/.test(entry.name) || /\.(test|spec|type-test)\./.test(entry.name)) continue;
            alive.add(file);
            try {
                const { mtimeMs: mtime, ctimeMs: ctime, size } = fs.statSync(file);
                let cached = cache?.get(file);
                if (!cached || cached.mtime !== mtime || cached.ctime !== ctime || cached.size !== size) {
                    const source = fs.readFileSync(file, 'utf8');
                    const found = new Set<number>();
                    if (!/AUTO-GENERATED/.test(source.slice(0, 180))) collect(source, found);
                    cached = { mtime, ctime, size, values: [...found] };
                    cache?.set(file, cached);
                }
                for (const value of cached.values) values.add(value);
            } catch (error) {
                if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error;
                cache?.delete(file);
            }
        }
    };
    for (const root of new Set(sourceRoots)) visit(root);
    if (cache) for (const file of cache.keys()) if (!alive.has(file)) cache.delete(file);
    const configured = JSON.stringify(settings);
    if (configured) collect(configured);
    return [...values].sort((left, right) => left - right);
}

export function watchSpacingValues(
    sourceRoots: readonly string[],
    settings: unknown,
    onChange: (values: readonly number[]) => void,
): () => void {
    const cache: SpacingCache = new Map();
    let previous = collectSpacingValues(sourceRoots, settings, cache).join(',');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watchers: fs.FSWatcher[] = [];
    try {
        for (const root of new Set(sourceRoots)) {
            if (!fs.existsSync(root)) continue;
            watchers.push(fs.watch(root, { recursive: true }, (_event, file) => {
                if (file && /(?:^|[\\/])(?:\.delba|node_modules|\.git|\.next[^\\/]*|dist|public)(?:[\\/]|$)/.test(String(file))) return;
                if (file && !/\.(css|scss|ts|tsx)$/.test(String(file))) return;
                if (file) cache.delete(path.join(root, String(file)));
                clearTimeout(timer);
                timer = setTimeout(() => {
                    try {
                        const values = collectSpacingValues(sourceRoots, settings, cache);
                        const next = values.join(',');
                        if (next === previous) return;
                        onChange(values);
                        previous = next;
                    } catch (error) {
                        console.error(error);
                    }
                }, 100);
            }));
        }
    } catch (error) {
        clearTimeout(timer);
        watchers.forEach(watcher => watcher.close());
        throw error;
    }
    return () => {
        clearTimeout(timer);
        watchers.forEach(watcher => watcher.close());
    };
}
