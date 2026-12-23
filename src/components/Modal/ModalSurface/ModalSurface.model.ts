'use client';

import { usePresetProps } from '../../../core/Preset/usePresetProps';
import { useRef, type MouseEvent } from 'react';
import { boxLayout, visibilityClasses, createLayoutClasses, classes as cx, type WithRef } from '#core';
import { useModalDrag } from './useModalDrag';
import { isOpenAnimate } from '../../../core/reveal/reveal';
import { useModalRuntime } from '../ModalProvider';
import { scrollbarProps } from '../../ScrollArea/scrollbar';
import { MODAL_DEFAULTS } from '../Modal.config';
import type { SurfaceProps as ModalSurfaceProps } from '../Modal.types';
import styles from './ModalSurface.module.scss';
import { useDialogLifecycle } from './DialogLifecycle';

const c = createLayoutClasses(styles);

export function useModalSurface(input: WithRef<ModalSurfaceProps, HTMLDivElement>) {
    const {
        frontend,
        ref,
        id,
        drag,
        children,
        controls,
        className = '',
        root_class_name,
        overlay_class_name,
        style: panelStyle,
        root_style,
        overlay_style,
        layout = MODAL_DEFAULTS.layout,
        state,
        closeOnOverlayClick = true,
        closeOn,
        scroll,
        overflow_visible = false,
        root_p,
        root_pt,
        root_pr,
        root_pb,
        root_pl,
        root_m,
        root_mt,
        root_mr,
        root_mb,
        root_ml,
        grow,
        align,
        justify,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledby,
        'data-point-events': dataPointEvents,
        link_state,
        ...panelBox
    } = usePresetProps(input);
    const { animate } = frontend?.motion ?? {};
    const { open, active, closing, suspended, dismiss: onClose, exitAfter } = useModalRuntime();
    const closeOnEscape = closeOn?.escape ?? true;
    // Коробка делится на две: отступы root* и grow — у слоя-подложки, остальное — у панели диалога.
    const root = boxLayout(c, {
        p: root_p,
        pt: root_pt,
        pr: root_pr,
        pb: root_pb,
        pl: root_pl,
        m: root_m,
        mt: root_mt,
        mr: root_mr,
        mb: root_mb,
        ml: root_ml,
        grow,
    });
    const panel = visibilityClasses(c, panelBox.hide);
    const overlayPressed = useRef(false);
    const { panelRef, offset, move } = useModalDrag({ drag, open, active, closing, suspended });
    const dialog = useDialogLifecycle({
        panel: panelRef,
        open,
        active,
        closing,
        suspended,
        escape: closeOnEscape,
        ignoreWithin: closeOn?.ignoreWithin,
        close: onClose,
        exitAfter,
    });
    const handleOverlayClick = () => {
        const pressed = overlayPressed.current;
        overlayPressed.current = false;
        if (active && pressed && (closeOn?.overlay ?? closeOnOverlayClick)) onClose();
    };

    return {
        root: {
            ref,
            link_state,
            'data-point-events': dataPointEvents,
            className: cx(styles.ModalSurface, root_class_name, ...root),
            'data-open': open,
            'data-entered': open,
            'data-closing': closing,
            'data-open-motion': isOpenAnimate(animate?.appearance) || undefined,
            role: 'presentation' as const,
            'aria-hidden': !open || !active,
            inert: !open || !active,
            align: align ?? MODAL_DEFAULTS.align,
            justify: justify ?? MODAL_DEFAULTS.justify,
            style: root_style,
        },
        overlay: {
            className: cx(styles.Overlay, overlay_class_name),
            style: overlay_style,
            onMouseDown: () => {
                overlayPressed.current = true;
            },
            onClick: handleOverlayClick,
            role: 'presentation' as const,
        },
        dialog: {
            id,
            state,
            ref: panelRef,
            role: 'dialog' as const,
            'aria-modal': true,
            'aria-label': ariaLabel,
            'aria-labelledby': ariaLabelledby,
            'data-smooth-scroll-ignore': true,
            tabIndex: -1,
            className: cx(
                styles.Panel,
                Boolean(controls) && styles.withControls,
                overflow_visible && styles.overflowVisible,
                ...c.value('preset', layout),
                ...panel,
                className,
            ),
            style: { ...panelStyle, ...(drag ? { translate: `${offset.x}px ${offset.y}px` } : {}) },
            onPointerDown: move,
            frontend: {
                ...frontend,
                motion: {
                    ...frontend?.motion,
                    open,
                },
            },
            onMouseDown: () => {
                overlayPressed.current = false;
            },
            onClick: (event: MouseEvent<HTMLElement>) => event.stopPropagation(),
            onKeyDown: dialog.onKeyDown,
        },
        scroll: {
            display: scroll?.layout === 'column' ? 'flex' as const : 'block' as const,
            dir: scroll?.layout === 'column' ? 'column' as const : undefined,
            ...scrollbarProps(scroll?.scrollbar),
            style: { ...scrollbarProps(scroll?.scrollbar).style, overflowY: scroll?.overflow },
            className: cx(
                'ui-scrollbar',
                styles.inner,
                overflow_visible && styles.innerOverflowVisible,
                scroll?.gutter === false && styles.noGutter,
                ...boxLayout(c, scroll ?? {}),
            ),
        },
        controls,
        children,
        close: onClose,
    };
}
