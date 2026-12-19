import type { Options, State } from './Edit.types';

/** Per-editor lifecycle, independent of product commands and DOM. */
export class EditSession {
    private options: Options;
    private before: string;
    private generation = 0;
    private continueAfterCommit = false;
    private nextSubmission = 0;
    private draining = false;
    private queue: { id: number; generation: number; options: Options; resolve: (saved: boolean) => void }[] = [];
    private listeners = new Set<() => void>();
    private state: State;

    constructor(options: Options) {
        this.options = options;
        this.before = options.value;
        this.state = this.initial(options);
    }

    private initial(options: Options): State {
        return {
            value: options.value,
            editing: options.editing ?? options.defaultEditing ?? false,
            pending: false,
            dirty: false,
            hasError: false,
            error: undefined,
        };
    }

    getSnapshot = (): State => this.state;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private patch(next: Partial<State>) {
        const state = { ...this.state, ...next };
        const unchanged = (Object.keys(state) as (keyof State)[]).every((key) =>
            Object.is(state[key], this.state[key]));
        if (unchanged) return;
        this.state = state;
        this.listeners.forEach((listener) => listener());
    }

    sync(options: Options) {
        const previous = this.options;
        this.options = options;
        if (options.scope !== previous.scope) {
            this.generation += 1;
            this.clearQueue();
            this.before = options.value;
            this.patch({ ...this.initial(options), submissions: undefined });
            return;
        }
        if (options.editing !== undefined && options.editing !== this.state.editing) {
            if (options.editing) this.before = options.value;
            this.patch({ editing: options.editing });
        }
        if (!options.onCommit || (!this.state.editing && options.value !== previous.value)) {
            this.patch({
                value: options.value,
                dirty: this.state.editing && options.value !== this.before,
            });
        }
        if (options.canEdit === false && this.state.editing && !this.state.pending) this.cancel();
    }

    private setEditing(editing: boolean) {
        this.patch({ editing });
        this.options.onEditingChange?.(editing);
    }

    start = () => {
        if (this.options.canEdit === false || (this.state.pending && !this.creation()) || this.state.editing) return;
        this.before = this.state.value;
        this.patch({ dirty: false, hasError: false, error: undefined });
        this.setEditing(true);
    };

    change = (value: string) => {
        if ((this.state.pending && !this.creation()) || this.options.canEdit === false) return;
        if (!this.options.onCommit) this.options.onChange?.(value);
        this.patch({ value, dirty: value !== this.before, hasError: false, error: undefined });
    };

    cancel = () => {
        if (this.state.pending) return;
        if (!this.options.onCommit) this.options.onChange?.(this.before);
        const value = this.options.onCommit ? this.options.value : this.before;
        this.patch({ value, dirty: false, hasError: false, error: undefined });
        this.setEditing(false);
    };

    commit = async (reason?: 'enter'): Promise<boolean> => {
        // Every creation trigger snapshots through the same queue; an old blur acknowledgement cannot own the next draft.
        if (this.creation()) {
            const result = this.enqueue();
            if (reason !== 'enter') this.setEditing(false);
            return result;
        }
        // Leaving the editor during an Enter save must not restore its focus on completion.
        if (this.state.pending && reason !== 'enter') this.continueAfterCommit = false;
        if (!this.state.editing || this.state.pending || this.options.canEdit === false)
            return false;
        const options = this.options;
        if (!options.onCommit) {
            this.patch({ dirty: false });
            this.setEditing(false);
            options.onDone?.();
            return true;
        }
        const next = options.trim ? this.state.value.trim() : this.state.value;
        if ((options.allowEmpty === false && !next) || next === options.value) {
            if (reason === 'enter' && options.continueOnEnter) return true;
            this.cancel();
            return true;
        }
        const generation = this.generation;
        this.continueAfterCommit = reason === 'enter' && Boolean(options.continueOnEnter);
        this.patch({ pending: true, hasError: false, error: undefined });
        try {
            await options.onCommit(next);
            if (generation !== this.generation) return false;
            const refreshed = this.options.value !== options.value;
            const value = options.resetOnCommit
                ? this.options.value
                : refreshed
                  ? this.options.value
                  : next;
            this.before = value;
            this.patch({ value, dirty: false, pending: false });
            this.setEditing(this.continueAfterCommit);
            options.onDone?.();
            return true;
        } catch (error) {
            if (generation !== this.generation) return false;
            this.patch({ pending: false, hasError: true, error });
            this.setEditing(true);
            return false;
        }
    };

    private creation() {
        return Boolean(this.options.continueOnEnter && this.options.resetOnCommit && this.options.onCommit);
    }

    private clearQueue() {
        for (const queued of this.queue) queued.resolve(false);
        this.queue = [];
    }

    private enqueue(): Promise<boolean> {
        if (!this.state.editing || this.options.canEdit === false) return Promise.resolve(false);
        const options = this.options;
        const value = options.trim ? this.state.value.trim() : this.state.value;
        if (!value || value === options.value) return Promise.resolve(false);
        if (this.state.submissions?.some(item => item.status !== 'failed' && item.value === value)) return Promise.resolve(false);
        const id = ++this.nextSubmission;
        const result = new Promise<boolean>(resolve => this.queue.push({ id, generation: this.generation, options, resolve }));
        this.before = options.value;
        this.patch({
            value: options.value, dirty: false, pending: true, hasError: false, error: undefined,
            submissions: [...(this.state.submissions ?? []), { id, value, status: 'queued' }],
        });
        void this.drain();
        return result;
    }

    private async drain() {
        if (this.draining) return;
        this.draining = true;
        while (this.queue.length) {
            const job = this.queue.shift()!;
            const submission = this.state.submissions?.find(item => item.id === job.id);
            if (!submission || job.generation !== this.generation) { job.resolve(false); continue; }
            if (this.options.canEdit === false) {
                this.patch({
                    pending: this.queue.length > 0,
                    submissions: this.state.submissions!.map(item => item.id === job.id
                        ? { ...item, status: 'failed', error: new Error('Editing unavailable') } : item),
                });
                job.resolve(false);
                continue;
            }
            this.patch({ submissions: this.state.submissions!.map(item => item.id === job.id ? { ...item, status: 'pending' } : item) });
            let saved = false;
            try {
                await job.options.onCommit!(submission.value);
                if (job.generation === this.generation) {
                    saved = true;
                    this.patch({ submissions: this.state.submissions!.filter(item => item.id !== job.id) });
                    job.options.onDone?.();
                }
            } catch (error) {
                if (job.generation === this.generation) this.patch({
                    submissions: this.state.submissions!.map(item => item.id === job.id ? { ...item, status: 'failed', error } : item),
                });
            }
            if (job.generation === this.generation) this.patch({ pending: this.queue.length > 0 });
            job.resolve(saved);
        }
        this.draining = false;
    }

    restoreSubmission = (id: number) => {
        if (this.options.canEdit === false || this.state.value.trim()) return;
        const submission = this.state.submissions?.find(item => item.id === id && item.status === 'failed');
        if (!submission) return;
        this.patch({
            value: submission.value, dirty: submission.value !== this.before, editing: true,
            hasError: false, error: undefined,
            submissions: this.state.submissions!.filter(item => item.id !== id),
        });
    };

    dispose() {
        this.generation += 1;
        this.clearQueue();
    }
}
