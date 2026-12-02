'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { parseRemoteSvg, parseSvg, type ParsedSvg } from './svg';
import { INLINE_ICONS } from '#frontend-generated/inline-icons';

const svgFetchCache = new Map<string, Promise<ParsedSvg>>();
// Синхронный кэш уже разобранных SVG. Позволяет отрисовать иконку в первом же рендере
// (без вспышки null → content), если тот же файл уже грузился ранее на клиенте.
const svgResolvedCache = new Map<string, ParsedSvg>();
// Реестр инлайн-иконок: сырой <svg>-текст, впечённый в бандл на этапе сборки
// (см. tools/icons.ts). Ключ — итоговый URL вида '/icons/...'.
// Даёт синхронную отрисовку в первом кадре и в SSR, без рантайм-fetch.
const inlineSvgRegistry = new Map<string, string>(Object.entries(INLINE_ICONS));
const svgGenerations = new Map<string, number>();

/**
 * Регистрирует инлайн-иконки (URL → сырой SVG-текст). Вызывается один раз при старте
 * приложения сгенерированным модулем. Идемпотентно — повторные ключи перезаписываются.
 */
export function registerInlineIcons(icons: Record<string, string>): void {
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
  if (inlineRaw != null) {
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
 * @param url — URL файла `.svg`; пустое значение игнорируется.
 */
export function preloadIcon(url: string | null | undefined): void {
  if (!url || typeof window === 'undefined' || typeof fetch !== 'function') return;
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
