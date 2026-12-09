import type { FrontendDebugCapture, FrontendMeasurement } from './Observation';

export type FrontendObservation = Readonly<{
    name: string;
    measurement: FrontendMeasurement;
}>;

export type FrontendObservationBatch = Readonly<{ observations: readonly FrontendObservation[]; dropped: number }>;

const metricNames = ['renderMs', 'baseRenderMs', 'commitCount', 'renderCount', 'networkMs', 'transferBytes', 'decodedBytes',
    'cacheHits', 'cacheMisses', 'httpStatus', 'interactionMs', 'longTaskMs', 'longTaskCount', 'layoutShift', 'encodedBytes', 'responseHeadersMs',
    'domContentLoadedMs', 'loadEventMs', 'firstPaintMs', 'firstContentfulPaintMs', 'resourceCount', 'firstVisibleMs'] as const;
const numeric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
function project(measurement: FrontendMeasurement): FrontendMeasurement {
    const metrics: Partial<Record<typeof metricNames[number], number | null>> = {};
    for (const name of metricNames) {
        const sample = measurement.metrics?.[name];
        if (sample !== undefined) metrics[name] = numeric(sample);
    }
    const outcome = ['completed', 'failed', 'cancelled', 'unknown'].includes(measurement.outcome) ? measurement.outcome : 'unknown';
    return { outcome, startedAt: numeric(measurement.startedAt), durationMs: numeric(measurement.durationMs), coverage: 'partial', metrics };
}

/** Opt-in browser adapter for the host's canonical authenticated transport.
 * No generated trace IDs, global recorder, storage, timer or endpoint. The
 * host binds the callback to its admitted trace and owns flush/lifetime. */
export function createFrontendDebugBridge(options: Readonly<{
    enabled: boolean;
    send(batch: FrontendObservationBatch): Promise<void> | void;
}>) {
    if (!options.enabled) return undefined;
    let pending: FrontendObservation[] = [];
    // Leave room for batch framing under the host's 32 KiB ingress limit.
    let pendingBytes = 0;
    const maxBatchBytes = 28 * 1024;
    let dropped = 0;
    const drop = (count = 1) => { dropped = Math.min(65536, dropped + count); };
    let closed = false;
    let sending = false;
    const capture: FrontendDebugCapture = {
        child(operation) {
            if (closed || !/^[a-zA-Z][a-zA-Z0-9_.:-]{0,79}$/.test(operation.name)) return undefined;
            let finished = false;
            const name = operation.name;
            return { finish(measurement) {
                if (closed || finished) return;
                finished = true;
                if (pending.length >= 128) { drop(); return; }
                // This boundary receives only the declared measurement projection,
                // never a DOM, URL, request, resource state or response.
                try {
                    const observation = { name, measurement: project(measurement) };
                    // All projected keys, names, outcomes and numeric values are ASCII.
                    const bytes = JSON.stringify(observation).length + 1;
                    if (pendingBytes + bytes > maxBatchBytes) { drop(); return; }
                    pendingBytes += bytes;
                    pending.push(observation);
                } catch { drop(); }
            } };
        },
    };
    return {
        capture,
        async flush() {
            if (closed || sending || (!pending.length && !dropped)) return;
            sending = true;
            const batch = { observations: pending, dropped };
            pending = []; pendingBytes = 0; dropped = 0;
            try { await options.send(batch); }
            catch { if (!closed) drop(batch.observations.length + batch.dropped); }
            finally { sending = false; }
        },
        dispose() { closed = true; pending = []; pendingBytes = 0; dropped = 0; },
    };
}
