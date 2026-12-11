import { beginFrontendSpan, observedStart, sample, type FrontendDebugCapture } from './Observation';

/** The resource owner selects the actual Resource Timing entry for this request.
 * Cross-origin zero sizes without TAO are unknown, not a confirmed cache hit. */
export function observeNetwork(capture: FrontendDebugCapture | undefined, name: string,
    entry: Pick<PerformanceResourceTiming, 'startTime' | 'duration' | 'transferSize' | 'decodedBodySize'> & Partial<Pick<PerformanceResourceTiming, 'encodedBodySize' | 'responseStart'>>,
    options: Readonly<{ sizesExposed?: boolean; cache?: 'hit' | 'miss' | 'unknown'; status?: number }> = {}) {
    const finish = beginFrontendSpan(capture, 'network.' + name);
    if (!finish) return;
    const size = (value: number) => value === 0 && !options.sizesExposed ? null : sample(value);
    const transferBytes = size(entry.transferSize), decodedBytes = size(entry.decodedBodySize);
    const networkMs = sample(entry.duration);
    const encodedBytes = entry.encodedBodySize === undefined ? null : size(entry.encodedBodySize);
    const responseHeadersMs = entry.responseStart && entry.responseStart >= entry.startTime ? sample(entry.responseStart - entry.startTime) : null;
    const status = options.status;
    const httpStatus = Number.isInteger(status) && status! >= 100 && status! <= 599 ? status! : null;
    finish({ outcome: httpStatus === null ? 'unknown' : httpStatus >= 400 ? 'failed' : 'completed',
        startedAt: observedStart(entry.startTime), durationMs: networkMs,
        coverage: transferBytes !== null && decodedBytes !== null && networkMs !== null && httpStatus !== null
            && (options.cache === 'hit' || options.cache === 'miss') ? 'measured' : 'partial',
        metrics: { networkMs, transferBytes, decodedBytes, encodedBytes, responseHeadersMs, httpStatus,
            cacheHits: options.cache === 'hit' ? 1 : options.cache === 'miss' ? 0 : null,
            cacheMisses: options.cache === 'miss' ? 1 : options.cache === 'hit' ? 0 : null } });
}

/** Cold/repeat is an explicit scenario classification, not an inference from
 * browser cache. The consumer calls visible() at observed usable UI, not paint. */
export function beginScreenOpening(capture: FrontendDebugCapture | undefined, name: string, opening: 'cold' | 'repeat') {
    const finish = beginFrontendSpan(capture, 'screen.' + name + '.' + opening);
    if (!finish) return undefined;
    const started = performance.now();
    const settle = (outcome: 'completed' | 'failed' | 'cancelled') => {
        const interactionMs = sample(performance.now() - started);
        finish({ outcome, startedAt: observedStart(started), durationMs: interactionMs, coverage: interactionMs === null ? 'unknown' : 'measured',
            metrics: { interactionMs } });
    };
    return Object.freeze({ visible: () => settle('completed'), cancel: () => settle('cancelled'), fail: () => settle('failed') });
}

type LayoutShift = PerformanceEntry & { value?: number; hadRecentInput?: boolean };

/** A bounded document-wide browser window. Long tasks and shifts are observed,
 * not causally attributed to an individual component. No entry names or targets
 * are retained. The host owns the lifetime; closing drains pending observations. */
export function observeBrowserWindow(capture: FrontendDebugCapture | undefined, name: string) {
    const finish = beginFrontendSpan(capture, 'browser.' + name);
    if (!finish) return undefined;
    const observers: PerformanceObserver[] = [];
    let longTaskCount: number | null = null;
    let longTaskMs: number | null = null;
    let layoutShift: number | null = null;
    let resourceCount: number | null = null;
    let samples = 0;
    let closed = false;
    const collect = (entries: readonly PerformanceEntry[]) => {
        for (const entry of entries) {
            if (samples++ >= 128) break;
            if (entry.entryType === 'longtask' && longTaskCount !== null && longTaskMs !== null && sample(entry.duration) !== null) {
                longTaskCount++;
                longTaskMs += entry.duration;
            } else if (entry.entryType === 'resource' && resourceCount !== null) {
                resourceCount++;
            } else if (entry.entryType === 'layout-shift' && layoutShift !== null) {
                const shift = entry as LayoutShift;
                if (shift.hadRecentInput === false && sample(shift.value) !== null) layoutShift += shift.value!;
            }
        }
    };
    function observe(type: 'longtask' | 'layout-shift' | 'resource') {
        if (typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes(type)) return false;
        let observer: PerformanceObserver | undefined;
        try {
            observer = new PerformanceObserver(list => { if (!closed) collect(list.getEntries()); });
            observer.observe({ type, buffered: false });
            observers.push(observer);
            return true;
        } catch { observer?.disconnect(); return false; }
    }
    if (observe('longtask')) { longTaskCount = 0; longTaskMs = 0; }
    if (observe('layout-shift')) layoutShift = 0;
    if (observe('resource')) resourceCount = 0;
    return () => {
        if (closed) return;
        closed = true;
        for (const observer of observers) {
            try { collect(observer.takeRecords()); } finally { observer.disconnect(); }
        }
        finish({ outcome: 'completed', coverage: observers.length ? 'partial' : 'unknown',
            metrics: { longTaskCount, longTaskMs, layoutShift, resourceCount } });
    };
}

/** A match is accepted only for one completed fetch entry within this request's
 * observed window. Ambiguous overlapping same-name requests remain unknown.
 * The caller resolves the URL locally; no name is emitted in a measurement. */
export function uniqueResourceTiming(entries: readonly PerformanceResourceTiming[], started: number, ended: number): PerformanceResourceTiming | undefined {
    if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started || entries.length > 128) return;
    const overlapping = entries.filter(entry => entry.initiatorType === 'fetch' &&
        entry.startTime <= ended && entry.responseEnd >= started);
    if (overlapping.length !== 1) return;
    const entry = overlapping[0]!;
    if (entry.startTime < started || entry.responseEnd > ended || entry.responseEnd < entry.startTime) return;
    return entry;
}

/** One actual document navigation entry, not a SPA navigation or inferred
 * data readiness. Paint milestones are browser timestamps, not layout CPU. */
export function observeDocumentNavigation(capture: FrontendDebugCapture | undefined, name: string,
    entry: Pick<PerformanceNavigationTiming, 'startTime' | 'duration' | 'responseStart' | 'domContentLoadedEventEnd' | 'loadEventEnd' | 'type'>,
    paints: readonly Pick<PerformanceEntry, 'name' | 'startTime'>[]) {
    const kind = ['navigate', 'reload', 'back_forward', 'prerender'].includes(entry.type) ? entry.type : 'unknown';
    const finish = beginFrontendSpan(capture, 'document.' + name + '.' + kind);
    if (!finish) return;
    const milestone = (value: number | undefined) => typeof value === 'number' && value > 0 && value >= entry.startTime ? sample(value - entry.startTime) : null;
    const paint = (name: string) => {
        const matches = paints.filter(item => item.name === name);
        return matches.length === 1 ? milestone(matches[0]!.startTime) : null;
    };
    const loadEventMs = milestone(entry.loadEventEnd);
    finish({ outcome: loadEventMs === null ? 'unknown' : 'completed', startedAt: observedStart(entry.startTime),
        durationMs: loadEventMs === null ? null : sample(entry.duration), coverage: 'partial',
        metrics: { responseHeadersMs: milestone(entry.responseStart), domContentLoadedMs: milestone(entry.domContentLoadedEventEnd),
            loadEventMs, firstPaintMs: paint('first-paint'), firstContentfulPaintMs: paint('first-contentful-paint') } });
}
