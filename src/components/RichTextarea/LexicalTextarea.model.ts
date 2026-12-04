import { resolveCollapseOptions } from '../../core/Collapse/Collapse';
import { usePresetProps } from '../../core/Preset/usePresetProps';
import {
    classes as cx,
    createLayoutClasses,
    mergeComponentStates,
    stateProps,
    visibilityClasses,
    splitBoxLayout,
    type WithRef,
} from '#core';
import { useInteractiveElement } from '#core/Element';
import { typographyClasses } from '../../core/base/shared-props';
import { UI_MESSAGES } from '../../core/base/messages';
import {
    DEFAULT_EDITOR_PLACEHOLDER_COLOR,
    DEFAULT_EDITOR_VARIANT,
    editorLayout,
    NO_VARIABLES,
} from './LexicalTextarea.config';
import type { Props } from './LexicalTextarea.types';
import type { LexicalTextareaHandle } from './types';
import { useLexicalTextarea } from './useLexicalTextarea';
import styles from './LexicalTextarea.module.scss';

const c = createLayoutClasses();

export function useLexicalTextareaSurface(
    input: WithRef<Props, LexicalTextareaHandle>,
) {
    const {
        ref,
        id,
        className,
        style,
        placeholder,
        placeholder_color = DEFAULT_EDITOR_PLACEHOLDER_COLOR,
        label,
        label_color,
        comment,
        variant = DEFAULT_EDITOR_VARIANT,
        content,
        variables = NO_VARIABLES,
        allowLink = true,
        onChange,
        minLength,
        maxLength,
        error,
        state,
        required,
        emptyMessage = UI_MESSAGES.richTextarea.required,
        validate,
        link_state,
        frontend,
        'data-point-events': dataPointEvents,
        ...props
    } = usePresetProps(input, {
        target: 'field',
        nativeOnly: ['variant'],
        defaults: { position: 'relative' },
    });
    const { perspective_3d, parallax, animate } = frontend?.motion ?? {};
    const collapse = resolveCollapseOptions(frontend?.collapse);
    const field = useLexicalTextarea(ref, {
        id,
        content,
        variables,
        onChange,
        minLength,
        maxLength,
        error,
        comment,
        required,
        emptyMessage,
        validate,
    });
    const { box } = splitBoxLayout(props);
    const layout = editorLayout(box);
    const popup = collapse?.open === false ? undefined : frontend?.popup;
    const element = useInteractiveElement({
        motion: { perspective_3d, parallax, animate },
        popup,
        linkState: link_state,
        className: cx(
            styles.LexicalTextarea,
            ...typographyClasses(c, layout.root),
            ...visibilityClasses(c, layout.root.hide),
            className,
        ),
        root: {
            style,
            ...stateProps(state),
            tabIndex: popup && popup.preset !== 'tooltip' ? 0 : undefined,
        },
    });

    return {
        ...element,
        root: {
            ...element.root,
            'data-point-events': dataPointEvents,
            'data-ui-collapse-layout': '',
        },
        collapse,
        label: label
            ? { id: `${field.id}-label`, color: label_color, required, children: label }
            : undefined,
        feedback: field.feedback,
        field: {
            ...field,
            layout: layout.field,
            label,
            required,
            placeholder,
            placeholder_color,
            variant,
            allowLink,
            state: mergeComponentStates(state, field.feedback.error && 'error'),
            focus: () => field.editor.ref.current?.focus(),
        },
    };
}
