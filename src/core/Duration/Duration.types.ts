import type { InputHTMLAttributes, RefCallback } from 'react';

export interface Options {
    /** Controlled total in minutes. */
    value: number;
    onChange(minutes: number): void;
    maxMinutes?: number;
    disabled?: boolean;
    /** Changing scope discards the previous entity's unfinished draft. */
    scope?: unknown;
}

export type Unit = 'hours' | 'minutes';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    value: string;
    'data-duration-unit': '60' | '1';
}

export interface Controller {
    hoursProps: InputProps;
    minutesProps: InputProps;
    /** Attach to the editor's containing element for nonpassive wheel handling. */
    rootRef: RefCallback<HTMLElement>;
    commit(): void;
    cancel(): void;
    clamp(value: number): number;
}
