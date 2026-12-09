/** Narrow measurement port implemented by the canonical DELBA Debug capture.
 * Frontend has no Backend runtime dependency and does not own trace IDs, history,
 * persistence, sampling, transport or authorization. No content/DOM/URL enters it. */
export type FrontendMeasurement = Readonly<{
    outcome: 'completed' | 'failed' | 'cancelled' | 'unknown';
    startedAt?: number | null;
    durationMs?: number | null;
    coverage?: 'measured' | 'partial' | 'unknown';
    metrics?: Readonly<Partial<Record<
        'renderMs' | 'baseRenderMs' | 'commitCount' | 'renderCount' | 'networkMs' | 'transferBytes'
        | 'decodedBytes' | 'cacheHits' | 'cacheMisses' | 'httpStatus' | 'interactionMs'
        | 'longTaskMs' | 'longTaskCount' | 'layoutShift' | 'encodedBytes' | 'responseHeadersMs'
        | 'domContentLoadedMs' | 'loadEventMs' | 'firstPaintMs' | 'firstContentfulPaintMs' | 'resourceCount' | 'firstVisibleMs', number | null>>>;
}>;

export interface FrontendDebugCapture {
    child(operation: Readonly<{ layer: 'frontend'; name: string; version: null }>): {
        finish(result: FrontendMeasurement): void;
    } | undefined;
}

export function beginFrontendSpan(capture: FrontendDebugCapture | undefined, name: string) {
    if (!capture || !/^[a-zA-Z][a-zA-Z0-9_.:-]{0,79}$/.test(name)) return undefined;
    try {
        const span = capture.child({ layer: 'frontend', name, version: null });
        if (!span) return undefined;
        let settled = false;
        return (measurement: FrontendMeasurement) => {
            if (settled) return;
            settled = true;
            try { span.finish(measurement); } catch { /* Optional observer isolation. */ }
        };
    } catch { return undefined; }
}

export function sample(value: number | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Browser relative times are not server wall times. Missing time origin stays unknown. */
export function observedStart(relative: number, origin = typeof performance === 'undefined' ? NaN : performance.timeOrigin): number | null {
    return Number.isFinite(relative) && relative >= 0 && Number.isFinite(origin) && origin >= 0 ? sample(origin + relative) : null;
}
