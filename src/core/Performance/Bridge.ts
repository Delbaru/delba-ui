import type { FrontendDebugCapture, FrontendMeasurement } from './Observation';

export type FrontendObservation = Readonly<{
    name: string;
    measurement: FrontendMeasurement;
}>;

/** Opt-in browser adapter for the host's canonical authenticated transport.
 * No generated trace IDs, global recorder, storage, timer or endpoint. The
 * host binds the callback to its admitted trace and owns flush/lifetime. */
export function createFrontendDebugBridge(options: Readonly<{
    enabled: boolean;
    send(batch: readonly FrontendObservation[]): Promise<void> | void;
}>) {
    if (!options.enabled) return undefined;
    let pending: FrontendObservation[] = [];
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
                if (pending.length >= 128) return;
                // This boundary receives only the declared measurement projection,
                // never a DOM, URL, request, resource state or response.
                try { pending.push({ name, measurement: structuredClone(measurement) }); } catch { /* Drop unavailable data. */ }
            } };
        },
    };
    return {
        capture,
        async flush() {
            if (closed || sending || !pending.length) return;
            sending = true;
            const batch = pending;
            pending = [];
            try { await options.send(batch); }
            catch { /* No retry or business failure from diagnostics. */ }
            finally { sending = false; }
        },
        dispose() { closed = true; pending = []; },
    };
}
