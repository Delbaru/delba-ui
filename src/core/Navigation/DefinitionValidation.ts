import type { Registry } from '../../navigation';

/** Browser-safe state values. Navigation never stores DTOs, files or credentials. */
export type Value = string | number | boolean | null;

export type Id = Extract<keyof Registry, string>;
export type Registered<NavigationId extends Id> = Registry[NavigationId] extends object
    ? Registry[NavigationId]
    : never;

/** Erased config shape; concrete state interfaces do not need a string index signature. */
export interface Registration {
    readonly id: string;
    readonly initial: object;
    readonly url: readonly string[];
    readonly fields?: object;
    readonly query?: object;
}

/** Serializable validation metadata shared by declarations, URL decoding and set(). */
export interface Field<FieldValue extends Value = Value> {
    readonly kind: 'string' | 'number' | 'boolean' | 'enum';
    readonly nullable?: boolean;
    readonly values?: readonly FieldValue[];
    readonly min?: number;
    readonly max?: number;
    readonly maxLength?: number;
}

export type Fields<State extends object> = {
    readonly [Key in keyof State]?: State[Key] extends Value ? Field<State[Key]> : never;
};

export interface Definition<State extends object = object> extends Registration {
    /** Literal section name, registered once in Frontend config. */
    readonly id: string;
    /** Safe initial state, also used when a URL field is absent or invalid. */
    readonly initial: Readonly<State>;
    /** Only these state fields may enter the URL. Missing/null values remove their query parameter. */
    readonly url: readonly Extract<keyof State, string>[];
    /** Explicit enum/number/boolean metadata; null defaults otherwise mean nullable strings. */
    readonly fields?: Fields<State>;
    /** Optional existing query names, e.g. { chatId: 'chat', messageId: 'around' }. */
    readonly query?: Partial<Record<Extract<keyof State, string>, string>>;
}

export const reserved = new Set(['set', 'instance', '__proto__', 'prototype', 'constructor']);
export const own = (value: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(value, key);

export const isPlain = (value: unknown): value is object => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};

type LiteralFields<State extends object> = {
    [Key in keyof State]-?: [NonNullable<State[Key]>] extends [never]
        ? never
        : NonNullable<State[Key]> extends string
            ? string extends NonNullable<State[Key]> ? never : Key
            : NonNullable<State[Key]> extends number
                ? number extends NonNullable<State[Key]> ? never : Key
                : never;
}[keyof State];

export type RequiredNavigationFields<State extends object> = [LiteralFields<State>] extends [never]
    ? object
    : { readonly fields: Fields<State> & Required<Pick<Fields<State>, LiteralFields<State>>> };

export function validateField(field: Field | undefined, key: string): void {
    if (!isPlain(field) || !['string', 'number', 'boolean', 'enum'].includes(field.kind)) {
        throw new Error(`Invalid Navigation field metadata: ${key}`);
    }
    if (field.nullable !== undefined && typeof field.nullable !== 'boolean') throw new Error(`Invalid Navigation nullable metadata: ${key}`);
    for (const bound of [field.min, field.max, field.maxLength]) {
        if (bound !== undefined && (typeof bound !== 'number' || !Number.isFinite(bound))) throw new Error(`Invalid Navigation field bounds: ${key}`);
    }
    if (field.min !== undefined && field.max !== undefined && field.min > field.max) throw new Error(`Invalid Navigation field bounds: ${key}`);
    if (field.maxLength !== undefined && (field.maxLength < 0 || !Number.isInteger(field.maxLength))) throw new Error(`Invalid Navigation string bound: ${key}`);
    if (field.kind === 'enum') {
        if (!Array.isArray(field.values) || !field.values.length || new Set(field.values).size !== field.values.length) {
            throw new Error(`Invalid Navigation enum metadata: ${key}`);
        }
        const kind = typeof field.values[0];
        if (kind !== 'string' && kind !== 'number') throw new Error(`Invalid Navigation enum metadata: ${key}`);
        if (field.values.some(value => typeof value !== kind || typeof value === 'number' && !Number.isFinite(value))) {
            throw new Error(`Invalid Navigation enum metadata: ${key}`);
        }
    }
}
