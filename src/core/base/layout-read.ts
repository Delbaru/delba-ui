/** Frame-scoped DOM reads, then publications. One queue per DOM document, never a global window. */
type Read = () => void | (() => void);
type Job = { read: Read; prepare?: () => void; cancelled: boolean };
type Queue = { frame: number | null; jobs: Set<Job> };
const queues = new WeakMap<Document, Queue>();

export function scheduleLayoutRead(document: Document, read: Read, prepare?: () => void): () => void {
    const view = document.defaultView;
    if (!view) return () => {};
    let queue = queues.get(document);
    if (!queue) {
        queue = { frame: null, jobs: new Set() };
        queues.set(document, queue);
    }
    const current = queue;
    const job = { read, prepare, cancelled: false };
    current.jobs.add(job);
    if (current.frame === null) {
        current.frame = view.requestAnimationFrame(() => {
            current.frame = null;
            const jobs = [...current.jobs];
            current.jobs.clear();
            // Some measurements (textarea shrink/grow) need a reset first.
            // Do every reset before the first layout read, not one per host.
            for (const entry of jobs) if (!entry.cancelled) entry.prepare?.();
            const publications: { job: Job; apply: () => void }[] = [];
            for (const entry of jobs) {
                if (entry.cancelled) continue;
                const apply = entry.read();
                if (apply) publications.push({ job: entry, apply });
            }
            for (const { job: entry, apply } of publications) {
                if (!entry.cancelled) apply();
            }
        });
    }
    return () => {
        job.cancelled = true;
        current.jobs.delete(job);
        if (!current.jobs.size && current.frame !== null) {
            view.cancelAnimationFrame(current.frame);
            current.frame = null;
        }
    };
}
