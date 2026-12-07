import { usePresetProps } from '../../core/Preset/usePresetProps';
import type { MouseEventHandler } from 'react';
import {
    visibilityClasses,
    createLayoutClasses,
    classes as cx,
    splitBoxLayout,
    stateProps,
    type WithRef,
} from '#core';
import { useInteractiveElement } from '#core/Element';
import { useTooltipScope } from '../../core/Popup/TooltipScope';
import { useFormScope } from '../../core/Form/Context';
import { usesNativeFormSubmit } from '../../core/Form/Surface';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import { useActionInvocation } from '../../hooks/useActionInvocation';
import { BUTTON_COLLAPSE_FRAME, DEFAULT_BUTTON_TYPE } from './Button.config';
import type { Props } from './Button.types';
import styles from './Button.module.scss';

const c = createLayoutClasses(styles);

export function useButton(input: WithRef<Props, HTMLElement>) {
    const action = input.frontend?.action;
    const form = useFormScope();
    const local = useActionInvocation({
        action: action?.run,
        onSettled: action?.run ? action.onSettled : undefined,
        actionName: action?.run ? action.actionName : undefined,
        identity: action?.run ? action.identity : undefined,
        admissionKey: action?.run ? action.admissionKey : undefined,
        onSuccess: action?.run ? action.onSuccess : undefined,
        onCancel: action?.run ? action.onCancel : undefined,
        concurrency: action?.run ? action.concurrency : undefined,
    });
    const pending = action?.controller?.pending ?? local.pending;
    const effectiveDisabled = !!input.disabled || pending || !!action?.disabled;

    // Pass derived behavior state separately from authored visual props.
    const resolved = usePresetProps(input, {}, stateProps(
        effectiveDisabled && 'disabled',
        pending && 'loading',
    ).state);
    const {
        ref,
        children,
        className,
        dir: _dir,
        justify: _justifyContent,
        align: _alignItems,
        text_align: _textAlign,
        gap: _gap,
        color: _color,
        font: _font,
        state,
        active: _active,
        disabled: _disabled,
        type = DEFAULT_BUTTON_TYPE,
        onClick,
        frontend,
        link_state,
        new_tab,
        'aria-busy': ariaBusy,
        ...props
    } = resolved;
    const { box, rest } = splitBoxLayout(props);
    const collapse = resolveCollapseOptions(frontend?.collapse);
    const tooltipScope = useTooltipScope();
    const scopedTitleHidden =
        frontend?.popup?.preset === 'tooltip' && frontend.popup.scoped === true && !tooltipScope;
    const isNativeButton = !rest.href;

    const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
        if (action?.controller) {
            if (isNativeButton && usesNativeFormSubmit(form, action.controller, event.currentTarget)) return;
            event.preventDefault();
            void action.controller.invoke();
            return;
        }

        if (!action?.run) return;
        event.preventDefault();
        void local.invoke();
    };

    const element = useInteractiveElement({
        as: 'button',
        ref,
        motion: frontend?.motion,
        popup: collapse?.open === false ? undefined : frontend?.popup,
        disabled: effectiveDisabled,
        linkState: link_state,
        className: cx(
            styles.Button,
            ...visibilityClasses(c, box.hide),
            className,
        ),
        afterEvents: [{ handlers: { onClick: handleClick }, cancelable: true }],
        root: {
            ...stateProps(state),
            ...rest,
            newTab: new_tab,
            title: scopedTitleHidden ? undefined : rest.title,
            ...(isNativeButton ? { type, disabled: effectiveDisabled } : undefined),
            'aria-busy': ariaBusy ?? (pending || undefined),
            onClick,
        },
    });

    return {
        ...element,
        collapse: collapse && { ...collapse, ...BUTTON_COLLAPSE_FRAME },
        children,
    };
}
