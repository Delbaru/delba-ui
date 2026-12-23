'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { svgCacheKey, getResolvedSvg, getInlineSvg, fetchSvgCached } from './svgCache';
export { register, resolveIconSource, fetchSvgCached, preload } from './svgCache';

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
