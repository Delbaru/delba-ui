import { useCallback, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { TextareaProps } from './Textarea.types';
import { scheduleLayoutRead } from '../../core/base/layout-read';
import { useSurfaceVisible } from '../../core/Surface';

/** Shared native editing; list syntax belongs to the caller. */
export function useTextareaEditing(
    target: RefObject<HTMLTextAreaElement | null>,
    options: Pick<
        TextareaProps,
        'autoGrow' | 'autoContinue' | 'rows' | 'disabled' | 'readOnly' | 'loading'
    >,
    value: string,
) {
    const visible = useSurfaceVisible();
    const visibility = useRef(visible);
    visibility.current = visible;
    const pending = useRef<(() => void) | null>(null);
    const cancelMeasure = useCallback(() => {
        pending.current?.();
        pending.current = null;
    }, []);
    const measure = useCallback(() => {
        const element = target.current;
        const view = element?.ownerDocument.defaultView;
        if (!options.autoGrow || !element || !view || pending.current || !visibility.current) return;
        const measurable = () => target.current === element && element.isConnected &&
            visibility.current && !element.ownerDocument.hidden && !element.closest('[hidden]');
        if (!measurable()) return;
        let previous = '';
        let prepared = false;
        pending.current = scheduleLayoutRead(element.ownerDocument, () => {
            pending.current = null;
            if (!prepared) return;
            const height = Math.min(element.scrollHeight, view.innerHeight * 0.4);
            return () => { element.style.height = height > 0 ? `${height}px` : previous; };
        }, () => {
            if (!measurable()) return;
            previous = element.style.height;
            prepared = true;
            element.style.height = 'auto';
        });
    }, [options.autoGrow, target]);

    useLayoutEffect(() => {
        const element = target.current;
        const view = element?.ownerDocument.defaultView;
        if (!options.autoGrow || !element || !view) return;
        const previousHeight = element.style.height;
        view.addEventListener('resize', measure);
        return () => {
            cancelMeasure();
            view.removeEventListener('resize', measure);
            element.style.height = previousHeight;
        };
    }, [measure, cancelMeasure, options.autoGrow, options.loading, target]);

    useLayoutEffect(() => {
        measure();
        return cancelMeasure;
    }, [measure, cancelMeasure, options.rows, options.loading, value, visible]);

    function continueLine(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (
            !options.autoContinue ||
            options.disabled ||
            options.readOnly ||
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.key !== 'Enter' ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey
        )
            return;
        const element = event.currentTarget;
        const next = options.autoContinue(
            element.value,
            element.selectionStart ?? element.value.length,
        );
        if (!next) return;
        const view = element.ownerDocument.defaultView;
        if (!view) return;
        const setter = Object.getOwnPropertyDescriptor(
            view.HTMLTextAreaElement.prototype,
            'value',
        )?.set;
        if (!setter) return;
        event.preventDefault();
        setter.call(element, next.value);
        element.dispatchEvent(new view.Event('input', { bubbles: true }));
        element.setSelectionRange(next.caret, next.caret);
        measure();
    }

    return { measure, continueLine };
}
