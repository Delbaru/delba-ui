export type FeedBoundary = 'start' | 'end';

/** A collection supplies data and status. Scroll only decides when to ask for a page. */
export type FeedEdge = {
    readonly available: boolean;
    readonly pending: boolean;
    readonly error?: string;
    /** The collection confirms the window has reached this boundary. */
    readonly complete?: boolean;
    /** False means the resource declined admission, so this boundary can still load. */
    load(): Promise<boolean | void>;
    retry(): Promise<boolean | void>;
};

export type FeedEdges = Readonly<Record<FeedBoundary, FeedEdge>>;

const automaticPageBudget = 4;
const boundaries = ['start', 'end'] as const;

function sameStatus(left: FeedEdge | undefined, right: FeedEdge | undefined) {
    return left?.available === right?.available && left?.pending === right?.pending &&
        left?.error === right?.error && left?.complete === right?.complete;
}

/** Stop on no progress and bound automatic filling even if retention moves both boundaries. */
export function createFeedEdgeRequests(settled: () => void) {
    const attempted: Partial<Record<FeedBoundary, string>> = {};
    const declined: Partial<Record<FeedBoundary, { boundary: string; revision: number }>> = {};
    let previous: FeedEdges | undefined;
    let revision = 0;
    let running = false;
    let remaining = automaticPageBudget;
    const canLoad = (edge: FeedBoundary, port: FeedEdge, boundary?: string) => {
        const lastDecline = declined[edge];
        return remaining > 0 && !running && !previous?.start.pending && !previous?.end.pending &&
            port.available && !port.pending && port.complete !== true && port.error === undefined &&
            (boundary === undefined || (
                attempted[edge] !== boundary &&
                (lastDecline?.boundary !== boundary || lastDecline?.revision !== revision)
            ));
    };

    return {
        canLoad,
        observe(edges: FeedEdges | undefined) {
            if (boundaries.some(edge => !sameStatus(previous?.[edge], edges?.[edge]))) ++revision;
            previous = edges;
        },
        onGesture() {
            remaining = automaticPageBudget;
            ++revision;
        },
        async load(edge: FeedBoundary, port: FeedEdge, boundary: string) {
            if (!canLoad(edge, port, boundary)) return;
            --remaining;
            running = true;
            const admissionRevision = revision;
            delete declined[edge];
            let admitted = true;
            try {
                admitted = (await port.load()) !== false;
            } catch {
                // The collection publishes the error. A rejected load is never retried automatically.
            } finally {
                if (admitted) attempted[edge] = boundary;
                else declined[edge] = { boundary, revision: admissionRevision };
                running = false;
                settled();
            }
        },
    };
}
