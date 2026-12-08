import { beginFrontendSpan, observedStart, sample, type FrontendDebugCapture } from './Observation';

/** The resource owner selects the actual Resource Timing entry for this request.
 * Cross-origin zero sizes without TAO are unknown, not a confirmed cache hit. */
export function observeNetwork(capture: FrontendDebugCapture | undefined, name: string,
    entry: Pick<PerformanceResourceTiming, 'startTime' | 'duration' | 'transferSize' | 'decodedBodySize'>,
    options: Readonly<{ sizesExposed?: boolean; cache?: 'hit' | 'miss' | 'unknown'; status?: number }> = {}) {
    const finish = beginFrontendSpan(capture, 'network.' + name);
    if (!finish) return;
    const size = (value: number) => value === 0 && !options.sizesExposed ? null : sample(value);
    const transferBytes = size(entry.transferSize), decodedBytes = size(entry.decodedBodySize);
    const networkMs = sample(entry.duration);
    const status = options.status;
    const httpStatus = Number.isInteger(status) && status! >= 100 && status! <= 599 ? status! : null;
    finish({ outcome: httpStatus === null ? 'unknown' : httpStatus >= 400 ? 'failed' : 'completed',
        startedAt: observedStart(entry.startTime), durationMs: networkMs,
        coverage: transferBytes !== null && decodedBytes !== null && networkMs !== null && httpStatus !== null
            && (options.cache === 'hit' || options.cache === 'miss') ? 'measured' : 'partial',
        metrics: { networkMs, transferBytes, decodedBytes, httpStatus,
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
        finish({ outcome, durationMs: interactionMs, coverage: interactionMs === null ? 'unknown' : 'measured',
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
    let samples = 0;
    let closed = false;
    const collect = (entries: readonly PerformanceEntry[]) => {
        for (const entry of entries) {
            if (samples++ >= 128) break;
            if (entry.entryType === 'longtask' && longTaskCount !== null && longTaskMs !== null && sample(entry.duration) !== null) {
                longTaskCount++;
                longTaskMs += entry.duration;
            } else if (entry.entryType === 'layout-shift' && layoutShift !== null) {
                const shift = entry as LayoutShift;
                if (shift.hadRecentInput === false && sample(shift.value) !== null) layoutShift += shift.value!;
            }
        }
    };
    function observe(type: 'longtask' | 'layout-shift') {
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
    return () => {
        if (closed) return;
        closed = true;
        for (const observer of observers) {
            try { collect(observer.takeRecords()); } finally { observer.disconnect(); }
        }
        finish({ outcome: 'completed', coverage: observers.length ? 'partial' : 'unknown',
            metrics: { longTaskCount, longTaskMs, layoutShift } });
    };
}
