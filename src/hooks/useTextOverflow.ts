'use client';

import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type MutableRefObject,
    type RefCallback,
} from 'react';
import { scheduleLayoutRead } from '../core/base/layout-read';
import { useSurfaceVisible } from '../core/Surface';

export interface UseTextOverflowResult<E extends HTMLElement = HTMLElement> {
    /** Ref на элемент, чьё переполнение по горизонтали отслеживаем (input / текстовый узел). Writable — можно мёржить. */
    ref: MutableRefObject<E | null>;
    /** Stable callback for conditionally mounted targets; retains the object ref for existing callers. */
    setNode: RefCallback<E>;
    /** true, когда контент не влезает и обрезается (`text-overflow: ellipsis`). */
    isOverflowing: boolean;
    /** Полный текст элемента (value для полей ввода, иначе textContent) — для показа в тултипе. */
    text: string;
}

const OVERFLOW_TOLERANCE = 1;
type Snapshot = { isOverflowing: boolean; text: string };

function readText(el: HTMLElement): string {
    const view = el.ownerDocument.defaultView;
    if (view && (el instanceof view.HTMLInputElement || el instanceof view.HTMLTextAreaElement)) {
        return el.value;
    }
    return el.textContent ?? '';
}

function observeOverflow(el: HTMLElement, publish: (snapshot: Snapshot) => void) {
    const doc = el.ownerDocument;
    const view = doc.defaultView;
    let active = true;
    let pending: (() => void) | null = null;
    let measuredText: string | undefined;
    const measurable = () => el.isConnected && !doc.hidden && !el.closest('[hidden]');

    const schedule = () => {
        if (!active || pending || !view || !measurable()) return;
        pending = scheduleLayoutRead(doc, () => {
            pending = null;
            if (!active || !measurable()) return;
            const text = readText(el);
            measuredText = text;
            const isOverflowing = el.scrollWidth - el.clientWidth > OVERFLOW_TOLERANCE;
            return () => {
                if (active && el.isConnected) publish({ isOverflowing, text });
            };
        });
    };
    const resize = view?.ResizeObserver ? new view.ResizeObserver(schedule) : null;
    resize?.observe(el);
    const mutation = view?.MutationObserver ? new view.MutationObserver(records => {
        const checked = new Map<Node, Set<string>>();
        for (const record of records) {
            if (record.type !== 'attributes') {
                schedule();
                return;
            }
            const name = record.attributeName;
            if (!name) continue;
            let names = checked.get(record.target);
            if (!names) {
                names = new Set();
                checked.set(record.target, names);
            }
            if (names.has(name)) continue;
            names.add(name);
            // React can temporarily clear input.name during an otherwise clean commit.
            // Compare the batch's initial value with its final value before invalidating layout.
            if ((record.target as Element).getAttribute(name) !== record.oldValue) {
                schedule();
                return;
            }
        }
    }) : null;
    mutation?.observe(el, { attributes: true, attributeOldValue: true, childList: true, characterData: true, subtree: true });
    // The box can stay the same size while inherited font or visibility changes.
    for (let ancestor = el.parentElement; ancestor; ancestor = ancestor.parentElement) {
        mutation?.observe(ancestor, {
            attributes: true,
            attributeOldValue: true,
            attributeFilter: ['class', 'style', 'hidden', 'dir', 'state', 'data-theme', 'data-state', 'data-scheme'],
        });
    }
    const fonts = doc.fonts;
    const resume = () => { if (!doc.hidden) schedule(); };
    fonts?.addEventListener('loadingdone', schedule);
    fonts?.addEventListener('loadingerror', schedule);
    view?.addEventListener('resize', schedule);
    doc.addEventListener('visibilitychange', resume);
    el.addEventListener('input', schedule);
    el.addEventListener('change', schedule);
    el.addEventListener('load', schedule, true);
    schedule();

    return {
        // React may assign the native value property without a DOM mutation.
        commit() {
            if (readText(el) !== measuredText) schedule();
        },
        dispose() {
            active = false;
            pending?.();
            pending = null;
            resize?.disconnect();
            mutation?.disconnect();
            fonts?.removeEventListener('loadingdone', schedule);
            fonts?.removeEventListener('loadingerror', schedule);
            view?.removeEventListener('resize', schedule);
            doc.removeEventListener('visibilitychange', resume);
            el.removeEventListener('input', schedule);
            el.removeEventListener('change', schedule);
            el.removeEventListener('load', schedule, true);
        },
    };
}

/** Measures only dirty targets, outside React's ref/layout-effect write phase. */
export function useTextOverflow<E extends HTMLElement = HTMLElement>(): UseTextOverflowResult<E> {
    const visible = useSurfaceVisible();
    const visibility = useRef(visible);
    visibility.current = visible;
    const ref = useRef<E | null>(null);
    const connection = useRef<{ node: E; owner: ReturnType<typeof observeOverflow> } | null>(null);
    const [state, setState] = useState<Snapshot>({ isOverflowing: false, text: '' });

    const disconnect = useCallback(() => {
        connection.current?.owner.dispose();
        connection.current = null;
    }, []);
    const connect = useCallback(() => {
        const node = ref.current;
        if (!visibility.current) {
            disconnect();
            return;
        }
        if (connection.current?.node !== node) {
            disconnect();
            if (node) {
                connection.current = {
                    node,
                    owner: observeOverflow(node, snapshot => {
                        setState(prev => prev.isOverflowing === snapshot.isOverflowing && prev.text === snapshot.text
                            ? prev : snapshot);
                    }),
                };
            }
        }
        connection.current?.owner.commit();
    }, [disconnect]);
    const setNode = useCallback((node: E | null) => {
        ref.current = node;
        connect();
    }, [connect]);

    // Supports object refs, controlled values and StrictMode effect replay.
    useLayoutEffect(connect);
    useLayoutEffect(() => disconnect, [disconnect]);

    return { ref, setNode, isOverflowing: state.isOverflowing, text: state.text };
}
