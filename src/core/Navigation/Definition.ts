/** Browser-safe state values. Navigation never stores DTOs, files or credentials. */
export type NavigationValue = string | number | boolean | null;

/** Augmented by the project's generated declaration, from its Frontend config. */
export interface NavigationRegistry {}

export type NavigationId = Extract<keyof NavigationRegistry, string>;
export type RegisteredNavigation<Id extends NavigationId> = NavigationRegistry[Id] extends object
    ? NavigationRegistry[Id]
    : never;

/** Erased config shape; concrete state interfaces do not need a string index signature. */
export interface NavigationRegistration {
    readonly id: string;
    readonly initial: object;
    readonly url: readonly string[];
    readonly fields?: object;
    readonly query?: object;
}

/** Serializable validation metadata shared by declarations, URL decoding and set(). */
export interface NavigationField<Value extends NavigationValue = NavigationValue> {
    readonly kind: 'string' | 'number' | 'boolean' | 'enum';
    readonly nullable?: boolean;
    readonly values?: readonly Value[];
    readonly min?: number;
    readonly max?: number;
    readonly maxLength?: number;
}

export type NavigationFields<State extends object> = {
    readonly [Key in keyof State]?: State[Key] extends NavigationValue ? NavigationField<State[Key]> : never;
};

export interface NavigationDefinition<State extends object = object> extends NavigationRegistration {
    /** Literal section name, registered once in Frontend config. */
    readonly id: string;
    /** Safe initial state, also used when a URL field is absent or invalid. */
    readonly initial: Readonly<State>;
    /** Only these state fields may enter the URL. Missing/null values remove their query parameter. */
    readonly url: readonly Extract<keyof State, string>[];
    /** Explicit enum/number/boolean metadata; null defaults otherwise mean nullable strings. */
    readonly fields?: NavigationFields<State>;
    /** Optional existing query names, e.g. { chatId: 'chat', messageId: 'around' }. */
    readonly query?: Partial<Record<Extract<keyof State, string>, string>>;
}

const reserved = new Set(['set', 'instance', '__proto__', 'prototype', 'constructor']);
const own = (value: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(value, key);

const isPlain = (value: unknown): value is object => {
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

type RequiredNavigationFields<State extends object> = [LiteralFields<State>] extends [never]
    ? object
    : { readonly fields: NavigationFields<State> & Required<Pick<NavigationFields<State>, LiteralFields<State>>> };

function validateField(field: NavigationField | undefined, key: string): void {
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

/** Pure declaration: no React, CSS, store, browser access or I/O at import/definition time.
 * @example
 * ui.navigation.define<{ tab: 'live' | 'history'; roomId: string | null }>({
 *   id: 'broadcasts', initial: { tab: 'live', roomId: null }, url: ['tab', 'roomId'],
 *   fields: { tab: ui.navigation.field.enum(['live', 'history']) },
 * });
 */
export function defineNavigation<State extends object>(definition: NavigationDefinition<State> & RequiredNavigationFields<State>): NavigationDefinition<State> {
    if (!isPlain(definition) || typeof definition.id !== 'string' || !definition.id || definition.id.length > 128) throw new Error('Navigation definition requires a bounded id.');
    if (!isPlain(definition.initial)) throw new Error('Navigation initial state must be a plain scalar object.');
    if (!Array.isArray(definition.url)) throw new Error('Navigation URL fields must be an array.');
    const url: NavigationDefinition<State>['url'] = definition.url;
    if (definition.fields !== undefined && !isPlain(definition.fields)) throw new Error('Navigation fields must be metadata.');
    if (definition.query !== undefined && !isPlain(definition.query)) throw new Error('Navigation query mapping must be an object.');
    const keys = Object.keys(definition.initial);
    if (keys.length > 64) throw new Error('Navigation accepts at most 64 scalar state fields.');
    for (const key of keys) {
        if (reserved.has(key)) throw new Error(`Navigation field is reserved: ${key}`);
    }
    if (new Set(url).size !== url.length) throw new Error('Navigation URL fields must be unique.');
    for (const key of url) {
        if (!own(definition.initial, key)) throw new Error(`Unknown Navigation URL field: ${key}`);
    }
    for (const key of Object.keys(definition.fields ?? {})) {
        if (!own(definition.initial, key)) throw new Error(`Unknown Navigation validation field: ${key}`);
        validateField((definition.fields as Record<string, NavigationField>)[key], key);
    }
    const queryNames = new Set<string>();
    for (const key of Object.keys(definition.query ?? {})) {
        if (!url.includes(key as Extract<keyof State, string>)) {
            throw new Error(`Navigation query mapping is not whitelisted: ${key}`);
        }
    }
    for (const key of url) {
        const query = definition.query?.[key] ?? key;
        if (typeof query !== 'string' || !query || query.length > 128 || queryNames.has(query)) throw new Error('Navigation query names must be bounded and unique.');
        queryNames.add(query);
    }
    validateNavigationPatch(definition, definition.initial);
    return Object.freeze<NavigationDefinition<State>>({
        ...definition,
        initial: Object.freeze({ ...definition.initial }),
        url: Object.freeze([...url]),
        fields: definition.fields ? Object.freeze(Object.fromEntries(
            Object.entries(definition.fields as Record<string, NavigationField>).map(([key, field]) => [key, Object.freeze({
                ...field,
                values: field.values ? Object.freeze([...field.values]) : undefined,
            })]),
        )) as NavigationFields<State> : undefined,
        query: definition.query ? Object.freeze({ ...definition.query }) : undefined,
    });
}

/** Field builders are metadata only; they do not install a runtime or read application config. */
export const navigationField = {
    /** Bounded string; nullable is explicit, and default maximum length is 4096 characters. */
    string<const Nullable extends boolean = false>(options: { nullable?: Nullable; maxLength?: number } = {}): NavigationField<Nullable extends true ? string | null : string> {
        return { kind: 'string', ...options };
    },
    boolean<const Nullable extends boolean = false>(options: { nullable?: Nullable } = {}): NavigationField<Nullable extends true ? boolean | null : boolean> {
        return { kind: 'boolean', ...options };
    },
    number<const Nullable extends boolean = false>(options: { nullable?: Nullable; min?: number; max?: number } = {}): NavigationField<Nullable extends true ? number | null : number> {
        return { kind: 'number', ...options };
    },
    /** Nonempty unique enum of one scalar type. Runtime validation does not infer alternatives from initial. */
    enum<const Values extends readonly (string | number)[], const Nullable extends boolean = false>(values: Values, options: { nullable?: Nullable } = {}): NavigationField<Nullable extends true ? Values[number] | null : Values[number]> {
        if (!values.length) throw new Error('Navigation enum requires at least one value.');
        return { kind: 'enum', values: Object.freeze([...values]), ...options } as NavigationField<Nullable extends true ? Values[number] | null : Values[number]>;
    },
};

export function navigationKeys<State extends object>(definition: NavigationDefinition<State>): Extract<keyof State, string>[] {
    return Object.keys(definition.initial) as Extract<keyof State, string>[];
}

export function navigationFieldFor<State extends object>(definition: NavigationDefinition<State>, key: Extract<keyof State, string>): NavigationField {
    const explicit = definition.fields?.[key] as NavigationField | undefined;
    if (explicit) return explicit;
    const initial = definition.initial[key];
    if (initial === null) return { kind: 'string', nullable: true };
    if (typeof initial === 'string') return { kind: 'string' };
    if (typeof initial === 'number') return { kind: 'number' };
    if (typeof initial === 'boolean') return { kind: 'boolean' };
    throw new Error(`Navigation state must contain scalar fields: ${key}`);
}

/** Runtime input validation also rejects unknown keys and non-scalar data. Errors omit values. */
export function validateNavigationPatch<State extends object>(definition: NavigationDefinition<State>, patch: Partial<State>): void {
    if (!isPlain(patch)) throw new Error('Navigation patch must be a plain object.');
    for (const key of Object.keys(patch) as Extract<keyof State, string>[]) {
        if (!own(definition.initial, key)) throw new Error(`Unknown Navigation field: ${key}`);
        const value = patch[key];
        const field = navigationFieldFor(definition, key);
        const valid = value === null
            ? field.nullable === true
            : field.kind === 'enum'
                ? field.values?.includes(value as NavigationValue) === true
                : field.kind === 'string'
                    ? typeof value === 'string' && value.length <= (field.maxLength ?? 4096)
                    : field.kind === 'number'
                        ? typeof value === 'number' && Number.isFinite(value) && value >= (field.min ?? -Infinity) && value <= (field.max ?? Infinity)
                        : typeof value === 'boolean';
        if (!valid) throw new Error(`Invalid Navigation field: ${key}`);
    }
}

/** Decode only whitelisted fields; invalid/duplicate values safely return to their initial value. */
export function decodeNavigationSearch<State extends object>(definition: NavigationDefinition<State>, search: string): Partial<State> {
    const params = new URLSearchParams(search.length <= 32768 ? search : '');
    const patch: Partial<State> = {};
    for (const key of definition.url) {
        const name = definition.query?.[key] ?? key;
        const values = params.getAll(name);
        const field = navigationFieldFor(definition, key);
        let value: unknown = definition.initial[key];
        const text = values[0];
        if (values.length === 1 && text !== undefined) {
            if (field.kind === 'boolean') value = text === 'true' ? true : text === 'false' ? false : undefined;
            else if (field.kind === 'number') value = text.trim() ? Number(text) : undefined;
            else if (field.kind === 'enum') value = field.values?.find(candidate => String(candidate) === text);
            else value = text;
        }
        const candidate = { [key]: value } as Partial<State>;
        try {
            validateNavigationPatch(definition, candidate);
            Object.assign(patch, candidate);
        } catch {
            Object.assign(patch, { [key]: definition.initial[key] });
        }
    }
    return patch;
}

/** Preserve unrelated query parameters while encoding the accepted whitelisted state. */
export function encodeNavigationSearch<State extends object>(definition: NavigationDefinition<State>, state: Readonly<State>, search = ''): string {
    const params = new URLSearchParams(search.length <= 32768 ? search : '');
    for (const key of definition.url) {
        const name = definition.query?.[key] ?? key;
        const value = state[key];
        if (value === null) params.delete(name);
        else params.set(name, String(value));
    }
    return params.toString();
}
