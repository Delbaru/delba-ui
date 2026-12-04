'use client';
import { resolveCollapseOptions } from '../../core/Collapse/Collapse';

import { usePresetProps } from '../../core/Preset/usePresetProps';
import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react';
import {
    classes as cx,
    createLayoutClasses,
    stateProps,
    fieldHelperPaddingLeft,
    type WithRef,
    fieldLayoutClasses,
    fieldRootLayoutClasses,
    nativeFieldLayout,
    splitBoxLayout,
} from '#core';
import { useFormField } from '#core/Form';
import { useCollapseState } from '../../hooks/useCollapseState';
import { isValueArray, selectFormValues } from './options';
import { selectDefaults, selectPanelVariables } from './Select.config';
import { useSelect } from './useSelect';
import type { Props } from './Select.types';
import styles from './Select.module.scss';

const classes = createLayoutClasses(styles, { local: { h: 'height' } });

export function useSelectField<T extends string>(input: WithRef<Props<T>, HTMLDivElement>) {
    const props = usePresetProps(input, { target: 'field', nativeOnly: ['variant', 'size'] });
    const geometryRef = useRef<HTMLDivElement>(null);
    const { box, rest: fieldProps } = splitBoxLayout(props);
    const {
        frontend,
        ref,
        className = '',
        field_class_name,
        style,
        options,
        search,
        name,
        form,
        value: valueProp,
        defaultValue,
        onChange,
        multiple,
        closeOnSelect = multiple !== true,
        showSelected = true,
        renderValue,
        placeholder = selectDefaults.placeholder,
        placeholder_color,
        hideChevron,
        loading = false,
        label,
        label_color,
        comment,
        variant,
        size,
        color,
        font,
        error: errorProp,
        disabled: disabledProp,
        required,
        emptyMessage = selectDefaults.emptyMessage,
        visibleOptions = selectDefaults.visibleOptions,
        scrollbar,
        panel,
        validate: validateProp,
        id: idProp,
        state,
        link_state,
        'aria-label': ariaLabel,
        'aria-describedby': describedBy,
        'data-point-events': dataPointEvents,
        ...restProps
    } = fieldProps;
    const collapse = resolveCollapseOptions(frontend?.collapse);
    const field = useFormField<T | null | T[]>(name);
    const bound =
        field &&
        valueProp === undefined &&
        (multiple
            ? isValueArray(field.value) || field.value === undefined
            : field.value === null || typeof field.value === 'string' || field.value === undefined);
    const boundValue = bound
        ? multiple
            ? isValueArray(field.value)
                ? (field.value as T[])
                : []
            : typeof field.value === 'string'
              ? (field.value as T)
              : null
        : valueProp;
    const disabled = disabledProp || Boolean(bound && field.disabled);
    // Хук хранит общий `T | null | T[]`; наружу значение уходит типом своей ветки `multiple`.
    const emitChange = (next: T | null | T[]) => {
        if (multiple) {
            if (isValueArray(next)) {
                if (bound) field.change(next);
                onChange?.(next);
            }
        } else if (!isValueArray(next)) {
            if (bound) field.change(next);
            onChange?.(next);
        }
    };

    const validateValue = (next: T | null | T[]) => {
        if (multiple) return isValueArray(next) ? validateProp?.(next) : undefined;
        return isValueArray(next) ? undefined : validateProp?.(next);
    };

    const hasExplicitSize = [box.w, box.min_w, box.max_w, box.h, box.min_h, box.max_h]
        .some(value => value !== undefined);
    const layoutProps = { ...box, color, placeholder_color };
    const appearance = { variant: variant ?? 'primary', size: size ?? (hasExplicitSize ? undefined : 'default') };

    const select = useSelect(ref, {
        options,
        search,
        form,
        value: boundValue,
        defaultValue,
        onChange: emitChange,
        multiple: multiple === true,
        closeOnSelect,
        showSelected,
        renderValue,
        placeholder,
        loading,
        disabled,
        required,
        emptyMessage,
        visibleOptions,
        validate: validateValue,
        id: idProp,
        error: errorProp ?? (bound ? field.error : undefined),
        label,
        comment,
        ariaLabel,
        describedBy,
        helperPadding: fieldHelperPaddingLeft(layoutProps.p, layoutProps.pl),
    });

    const rootCollapse = useCollapseState(collapse ?? { open: true });
    const { defaultOpen: _defaultCollapseOpen, ...collapseSettings } = collapse ?? {};
    const isCollapsed = !rootCollapse.open;

    useEffect(() => {
        if (isCollapsed) select.popup.close(false);
    }, [select.popup.close, isCollapsed]);

    const panelStyle = {
        '--select-visible-options': String(select.popup.visibleOptions),
    } as CSSProperties;

    return {
        select,
        loading,
        search,
        multiple,
        scrollbar,
        frame: {
            label: label
                ? { ...select.label, text: label, required, color: label_color }
                : undefined,
            feedback: select.feedback.below,
            layout: {
                ...restProps,
                frontend: {
                    ...frontend,
                    collapse: collapse
                        ? {
                            ...collapseSettings,
                            open: rootCollapse.open,
                            onOpenChange: rootCollapse.changeOpen,
                        }
                        : undefined,
                },
                className: cx(
                    styles.Select,
                    styles.SelectWrapper,
                    ...fieldRootLayoutClasses(classes, { hide: box.hide }),
                    ...classes.value('font', font ? [font, font, font] : undefined),
                    className,
                ),
                style,
                link_state,
                'data-point-events': dataPointEvents,
                ...stateProps(
                    state,
                    select.feedback.error && 'error',
                    disabled && 'disabled',
                    select.popup.open && 'open',
                ),
            },
        },
        trigger: {
            font,
            'data-ui-form-field': bound ? name : undefined,
            'aria-invalid': props['aria-invalid'] ?? select.trigger.accessibility['aria-invalid'],
            'aria-controls': select.trigger.accessibility['aria-controls'],
            select,
            search: search
                ? { ...search, placeholder: search.placeholder ?? placeholder }
                : undefined,
            loading,
            disabled,
            required,
            placeholder_color,
            hideChevron,
        },
        dropdown: {
            'data-ui-preset-field': '',
            ref: geometryRef,
            open: select.popup.open,
            keyboard: search ? ('content' as const) : undefined,
            preserveFocus: Boolean(search),
            returnFocus: search ? select.trigger.inputRef : undefined,
            onOpenChange: select.popup.change,
            onClick(event: MouseEvent<HTMLElement>) {
                if (
                    event.target === event.currentTarget &&
                    !event.defaultPrevented &&
                    !disabled &&
                    (!loading || search)
                ) {
                    select.popup.change(!select.popup.open);
                }
            },
            className: cx(
                styles.field,
                ...classes.value('variant', appearance.variant),
                ...classes.value('size', appearance.size),
                ...fieldLayoutClasses(classes, nativeFieldLayout(layoutProps)),
                field_class_name,
            ),
            style: panelStyle,
            ...stateProps(
                state,
                select.feedback.error && 'error',
                disabled && 'disabled',
                select.popup.open && 'open',
            ),
            panel: {
                portal: true,
                offset: -1,
                matchTriggerWidth: true,
                ...panel,
                // Dropdown's surface defaults to block. Own the list's flex
                // constraint through props so utility styles cannot defeat it.
                display: 'flex' as const,
                dir: 'column' as const,
                anchorRef: geometryRef,
                inheritVariables: selectPanelVariables,
                className: cx(styles.Dropdown, search && styles.SearchDropdown),
                style: panelStyle,
                onKeyDown: select.trigger.onKeyDown,
            },
        },
        form: {
            name,
            id: form,
            values:
                name && !disabled ? selectFormValues(select.value.current, multiple === true) : [],
        },
    };
}
