import { sameValue, snapshotValue } from './Draft';

function plain(value: unknown): value is Record<string, unknown> {
    if (!value || typeof value !== 'object') return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

/** Acknowledgement changes untouched paths and preserves edits made after submission. */
export function reconcileDraftValue<T>(current: T, submitted: T, saved: T): T {
    if (sameValue(current, submitted)) return snapshotValue(saved);
    if (!plain(current) || !plain(submitted) || !plain(saved)) return current;

    const result = { ...current } as Record<string, unknown>;
    for (const key of new Set([...Object.keys(submitted), ...Object.keys(saved)])) {
        const present = Object.hasOwn(current, key);
        const wasPresent = Object.hasOwn(submitted, key);
        const savedPresent = Object.hasOwn(saved, key);
        if (present === wasPresent && sameValue(current[key], submitted[key])) {
            if (!savedPresent) {
                delete result[key];
                continue;
            }
            Object.defineProperty(result, key, {
                value: snapshotValue(saved[key]), enumerable: true, writable: true, configurable: true,
            });
        } else if (present && wasPresent && savedPresent) {
            Object.defineProperty(result, key, {
                value: reconcileDraftValue(current[key], submitted[key], saved[key]),
                enumerable: true, writable: true, configurable: true,
            });
        }
    }
    return result as T;
}

export interface DraftEqualityOptions {
    /** Ignore absent JSON properties only for equality; snapshots keep the original shape. */
    undefinedProperties?: 'preserve' | 'ignore';
}

export function sameDraftValue(left: unknown, right: unknown, options: DraftEqualityOptions = {}): boolean {
    if (options.undefinedProperties !== 'ignore') return sameValue(left, right);
    if (Object.is(left, right)) return true;
    if (Array.isArray(left) && Array.isArray(right)) {
        return left.length === right.length && left.every((value, index) => sameDraftValue(value, right[index], options));
    }
    if (!plain(left) || !plain(right)) return false;
    const keys = Object.keys(left).filter(key => left[key] !== undefined);
    const otherKeys = Object.keys(right).filter(key => right[key] !== undefined);
    return keys.length === otherKeys.length && keys.every(key =>
        Object.hasOwn(right, key) && sameDraftValue(left[key], right[key], options));
}

export { snapshotValue as snapshotDraftValue };
