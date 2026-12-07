'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { isIconComponentSource, parseRemoteSvg, parseSvg, type Component, type ParsedSvg, type SourceInput, type ResolvedSource } from './svg';
import { INLINE_ICONS } from '#frontend-generated/inline-icons';

const svgFetchCache = new Map<string, Promise<ParsedSvg>>();
// Синхронный кэш уже разобранных SVG. Позволяет отрисовать иконку в первом же рендере
// (без вспышки null → content), если тот же файл уже грузился ранее на клиенте.
const svgResolvedCache = new Map<string, ParsedSvg>();
// One registry owns project names and the build-time URL → SVG manifest.
// Register the same definitions before SSR and hydration, never during render.
const inlineSvgRegistry = new Map<string, string | Component>(Object.entries(INLINE_ICONS));
const svgGenerations = new Map<string, number>();

/**
  * Registers trusted project SVG markup or components by name. Generated URL keys
  * use this same registry. Initialize identical definitions on server and client;
  * changing a definition invalidates both paint caches and older requests.
  */
export function register(icons: Record<string, string | Component>): void {
    for (const [key, svg] of Object.entries(icons)) {
        if (inlineSvgRegistry.get(key) === svg) continue;

        inlineSvgRegistry.set(key, svg);
        svgGenerations.set(key, (svgGenerations.get(key) ?? 0) + 1);
        // Модуль-реестр живёт дольше манифеста: dev-сервер перечитывает манифест горячо, и без сброса
        // разобранная копия старого SVG отдавалась бы до перезапуска процесса.
        svgResolvedCache.delete(svgCacheKey(key, true));
        svgResolvedCache.delete(svgCacheKey(key, false));
        svgFetchCache.delete(svgCacheKey(key, true));
        svgFetchCache.delete(svgCacheKey(key, false));
    }
}

/** Named components and build-time SVGs share one registry on the server and client. */
export function resolveIconSource(source?: SourceInput): ResolvedSource {
    if (!source) return { kind: 'empty' };
    if (typeof source === 'string') return { kind: 'url', url: source };
    if (isIconComponentSource(source)) return { kind: 'component', component: source };

    const component = source.component ?? (isIconComponentSource(source.src) ? source.src : undefined);
    if (component) return { kind: 'component', component };
    if (typeof source.src === 'string' && source.src) return { kind: 'url', url: source.src };
    if (!source.name) return { kind: 'empty' };

    const localUrl = `/icons/${source.name.split('/').map(encodeURIComponent).join('/')}.svg`;
    const key = inlineSvgRegistry.has(source.name) ? source.name : localUrl;
    const registered = inlineSvgRegistry.get(key);
    if (registered == null) return { kind: 'empty' };
    return typeof registered === 'string'
        ? { kind: 'url', url: key }
        : { kind: 'component', component: registered };
}

function svgCacheKey(url: string, normalizeContent: boolean): string {
    return `${url}::${normalizeContent ? 'normalized' : 'raw'}`;
}

function getResolvedSvg(url: string | null, normalizeContent: boolean): ParsedSvg | null {
    if (!url) return null;

    const cacheKey = svgCacheKey(url, normalizeContent);
    const cached = svgResolvedCache.get(cacheKey);
    if (cached) return cached;

    // Инлайн-иконка из бандла: разбираем синхронно один раз и кладём в кэш.
    // Если запись битая — деградируем к обычному fetch-пути (ниже), не роняя рендер.
    const inlineRaw = inlineSvgRegistry.get(url);
    if (typeof inlineRaw === 'string') {
        try {
            const parsed = parseSvg(inlineRaw, normalizeContent);
            svgResolvedCache.set(cacheKey, parsed);
            return parsed;
        } catch {
            /* fall through to fetch */
        }
    }

    return null;
}

// Реестр впечён в бандл и регистрируется до рендера и на сервере, и на клиенте — расхождения нет.
function getInlineSvg(url: string | null, normalizeContent: boolean): ParsedSvg | null {
    if (!url || !inlineSvgRegistry.has(url)) return null;

    return getResolvedSvg(url, normalizeContent);
}

/** Internal shared request, exported here for deterministic cache lifecycle tests. */
export function fetchSvgCached(url: string, normalizeContent = false): Promise<ParsedSvg> {
    const cacheKey = svgCacheKey(url, normalizeContent);

    const cached = svgFetchCache.get(cacheKey);
    if (cached) return cached;
    const generation = svgGenerations.get(url) ?? 0;

    const request = fetch(url)
        .then((res) => {
            if (!res.ok) {
                throw new Error(`Failed to load SVG: ${url}`);
            }

            return res.text();
        })
        .then((text) => parseRemoteSvg(text, normalizeContent))
        .then((parsed) => {
            if ((svgGenerations.get(url) ?? 0) !== generation) {
                const current = getResolvedSvg(url, normalizeContent);
                if (current) return current;
                return fetchSvgCached(url, normalizeContent);
            }
            svgResolvedCache.set(cacheKey, parsed);
            return parsed;
        })
        .catch((error) => {
            if ((svgGenerations.get(url) ?? 0) !== generation) {
                const current = getResolvedSvg(url, normalizeContent);
                if (current) return current;
            }
            if (svgFetchCache.get(cacheKey) === request) svgFetchCache.delete(cacheKey);
            throw error;
        });

    svgFetchCache.set(cacheKey, request);
    return request;
}

/**
  * Прогревает кэш SVG-иконки заранее — до того, как она понадобится на экране, чтобы кнопка
  * не стояла пустой, пока файл едет. Греет оба ключа кэша (сырой и перекрашиваемый): какой
  * попросит `Icon`, звонящему знать незачем. Ошибка загрузки глотается — `Icon` повторит сам.
  * Инлайн-иконку из бандла не грузит; на сервере (нет `window` или `fetch`) ничего не делает.
  * @param source — Explicit URL, component or registered named source; empty values are ignored.
  */
export function preload(source: SourceInput | null): void {
    if (!source || typeof window === 'undefined' || typeof fetch !== 'function') return;
    const resolved = resolveIconSource(source);
    if (resolved.kind !== 'url') return;
    const url = resolved.url;
    for (const normalizeContent of [false, true]) {
        if (getResolvedSvg(url, normalizeContent)) continue;
        fetchSvgCached(url, normalizeContent).catch(() => undefined);
    }
}

export interface FetchedSvgState {
    content: string | null;
    viewBox?: string;
    rootFill?: string;
}

// Кэш загруженных в первом рендере — только вне гидрации: сервер его не видит, и иконка, догруженная до
// гидрации отложенной (Suspense) секции, дала бы расхождение, которое React не чинит, — пустой <svg>
// навсегда. Инлайн-реестр этого ограничения не несёт: он одинаков на сервере и клиенте.
// Гидрацию узнаём по снимку: пока она идёт, useSyncExternalStore отдаёт серверный (false).
const noopSubscribe = () => () => {};

export function useFetchedSvg(url: string | null, normalizeContent = false): FetchedSvgState {
    const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
    const sourceKey = url ? svgCacheKey(url, normalizeContent) : null;
    const cached = getInlineSvg(url, normalizeContent) || (hydrated && getResolvedSvg(url, normalizeContent));
    const currentSource = cached || { content: null, viewBox: undefined, rootFill: undefined };
    const [state, setState] = useState<FetchedSvgState & { sourceKey: string | null }>(
        () => ({ sourceKey, ...currentSource }),
    );

    useEffect(() => {
        let cancelled = false;

        if (!url) {
            setState({ sourceKey, content: null, viewBox: undefined, rootFill: undefined });
            return () => { cancelled = true; };
        }

        // Уже разобранный SVG берём синхронно — без повторного fetch и без вспышки пустого состояния.
        const resolved = getResolvedSvg(url, normalizeContent);
        if (resolved) {
            setState({ sourceKey, ...resolved });
            return () => { cancelled = true; };
        }

        setState({ sourceKey, content: null, viewBox: undefined, rootFill: undefined });

        fetchSvgCached(url, normalizeContent)
            .then(({ content, viewBox, rootFill }) => {
                if (!cancelled) {
                    setState({ sourceKey, content, viewBox, rootFill });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setState({ sourceKey, content: null, viewBox: undefined, rootFill: undefined });
                }
            });

        return () => { cancelled = true; };
    }, [url, normalizeContent, sourceKey]);

    // A prop change must not report the previous source as the new swap content.
    return state.sourceKey === sourceKey ? state : currentSource;
}
