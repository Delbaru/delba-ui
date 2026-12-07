import type { ChangeEvent, KeyboardEvent, RefCallback } from 'react';

export type Element = HTMLInputElement | HTMLTextAreaElement;

/** Local submitted drafts; these are never confirmed domain records. */
export type Submission = Readonly<{
    id: number;
    value: string;
    status: 'queued' | 'pending' | 'failed';
    error?: unknown;
}>;

export interface State {
    value: string;
    editing: boolean;
    pending: boolean;
    dirty: boolean;
    hasError: boolean;
    error: unknown;
    submissions?: readonly Submission[];
}

export interface Options {
    value: string;
    /** Changing identity discards the draft and ignores completion of the old save. */
    scope?: string;
    /** Controlled draft mode; the consumer owns each keystroke. */
    onChange?: (value: string) => void;
    /** Commit mode; reject on failure. The mechanism retains the draft and error. */
    onCommit?: (value: string) => Promise<unknown>;
    /** Controlled open state; onEditingChange reports requests to its owner. */
    editing?: boolean;
    defaultEditing?: boolean;
    onEditingChange?: (editing: boolean) => void;
    onDone?: () => void;
    canEdit?: boolean;
    multiline?: boolean;
    trim?: boolean;
    allowEmpty?: boolean;
    /** A successful creation returns the editor to its empty initial value. */
    resetOnCommit?: boolean;
    /** With resetOnCommit, Enter queues submitted drafts and immediately opens the next empty draft. */
    continueOnEnter?: boolean;
    autoContinue?: (value: string, caret: number) => { value: string; caret: number } | null;
    /** Editing, dirty or pending. Unmount reports false for leave guards. */
    onActivityChange?: (active: boolean) => void;
}

export interface Controller extends State {
    start(): void;
    cancel(): void;
    commit(): Promise<boolean>;
    change(value: string): void;
    restoreSubmission(id: number): void;
    inputProps: {
        ref: RefCallback<Element>;
        value: string;
        readOnly: boolean;
        'aria-busy': boolean;
        'aria-invalid': boolean;
        onChange(event: ChangeEvent<Element>): void;
        onBlur(): void;
        onKeyDown(event: KeyboardEvent<Element>): void;
    };
}
