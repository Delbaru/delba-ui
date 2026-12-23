'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { beginGesture as beginPointerGesture } from '../../../core/base/pointer-gesture';
import type { SurfaceProps } from '../Modal.types';

type DragState = {
    drag: SurfaceProps['drag'];
    open: boolean;
    active: boolean;
    closing: boolean;
    suspended: boolean;
};

export function useModalDrag({ drag, open, active, closing, suspended }: DragState) {
    const panelRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const gesture = useRef<ReturnType<typeof beginPointerGesture>>(null);
    useEffect(() => {
        if (!open) {
            gesture.current?.cancel();
            if (closing && !suspended) setOffset({ x: 0, y: 0 });
        }
        return () => gesture.current?.cancel();
    }, [open, closing, suspended]);
    const move = (event: PointerEvent<HTMLElement>) => {
        const node = panelRef.current;
        const target = event.target;
        if (!drag || !node || !active || !(target instanceof Element)) return;
        const handle = target.closest<HTMLElement>(drag.handle);
        if (!handle || !node.contains(handle)) return;
        if (target.closest('button,a,input,textarea,select,[contenteditable="true"]')) return;
        gesture.current?.cancel();
        const rect = node.getBoundingClientRect();
        const start = offset;
        const startX = event.clientX;
        const startY = event.clientY;
        const margin = drag.margin ?? 8;
        const view = node.ownerDocument.defaultView!;
        gesture.current = beginPointerGesture(
            {
                currentTarget: handle,
                button: event.button,
                pointerId: event.pointerId,
                clientX: event.clientX,
                clientY: event.clientY,
                isPrimary: event.isPrimary,
            },
            {
                preventSelection: true,
                suppressClick: true,
                onMove: (next) =>
                    setOffset({
                        x:
                            start.x +
                            Math.max(
                                margin - rect.left,
                                Math.min(
                                    view.innerWidth - rect.right - margin,
                                    next.clientX - startX,
                                ),
                            ),
                        y:
                            start.y +
                            Math.max(
                                margin - rect.top,
                                Math.min(
                                    view.innerHeight - rect.bottom - margin,
                                    next.clientY - startY,
                                ),
                            ),
                    }),
                onFinish: () => {
                    gesture.current = null;
                },
            },
        );
    };
    return { panelRef, offset, move };
}
