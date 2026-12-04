import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';
import type React from 'react';
import type { SearchProps as SelectSearchProps } from './Select.types';

import { useMergedRefs } from '#core';
import { useFieldFeedback, type FieldMessage } from '../Field';
import { UI_MESSAGES, formatUiMessage } from '../../core/base/messages';
import { useFormReset } from '../../core/useFormReset';
import {
  defaultEqual,
  getFocusedOptionIndex,
  resolveSelectCatalog,
  moveSelectFocus,
  type SelectItem,
  type SelectOption,
} from './options';

export interface SelectRenderValuePayload<T extends string = string> {
  selectedOption: SelectOption<T> | null;
  selectedOptions: SelectOption<T>[];
  multiple: boolean;
  placeholder: string;
  hasSelectedValue: boolean;
}

/** Значение внутри хука — общий `T | null | T[]`; тип своей ветки `multiple` наружу отдаёт Select. */
export interface SelectConfig<T extends string> {
  options: readonly SelectItem<T>[];
  search?: SelectSearchProps;
  value?: T | null | T[];
  defaultValue?: T | null | T[];
  onChange: (value: T | null | T[]) => void;
  multiple: boolean;
  closeOnSelect: boolean;
  showSelected: boolean;
  renderValue?: (payload: SelectRenderValuePayload<T>) => React.ReactNode;
  placeholder: string;
  loading: boolean;
  disabled?: boolean;
  required?: boolean;
  emptyMessage: string;
  visibleOptions: number;
  validate: (value: T | null | T[]) => string | undefined;
  id?: string;
  form?: string;
  error?: string;
  label?: string;
  comment?: string;
  ariaLabel?: string;
  describedBy?: string;
  helperPadding?: FieldMessage['paddingLeft'];
}

/** Поведение Select: значение, раскрытие, пункт в фокусе, клавиатура, проверка. Вид — в Select.tsx. */
export function useSelect<T extends string>(
  ref: Ref<HTMLDivElement> | undefined,
  config: SelectConfig<T>,
) {
  const {
    options,
    search,
    value: valueProp,
    defaultValue,
    onChange,
    multiple,
    closeOnSelect,
    showSelected,
    renderValue,
    placeholder,
    loading,
    disabled,
    required,
    emptyMessage,
    visibleOptions,
    validate: validateProp,
    id: idProp,
    error: errorProp,
    label,
    comment,
    ariaLabel,
  } = config;

  const [uncontrolledValue, setUncontrolledValue] = useState<T | null | T[]>(
    defaultValue ?? (multiple ? [] : null),
  );

  const value = valueProp !== undefined ? valueProp : uncontrolledValue;
  const selectedMemory = useRef<SelectOption<T>[]>([]);

  const catalog = useMemo(
    () => resolveSelectCatalog({ options: search && loading ? [] : options, value, multiple, showSelected,
      selectedFallback: search ? selectedMemory.current : undefined }),
    [options, value, multiple, showSelected, search, loading],
  );
  const {
    selectedOption,
    selectedOptions,
    options: dropdownOptions,
    items: dropdownItems,
    many: valueArray,
    single: valueSingle,
    hasValue: hasSelectedValue,
  } = catalog;
  useEffect(() => {
    selectedMemory.current = selectedOption ? [selectedOption] : selectedOptions;
  }, [selectedOption, selectedOptions]);

  const defaultDisplayContent = hasSelectedValue
    ? multiple
      ? formatUiMessage(UI_MESSAGES.select.selectedCount, { count: selectedOptions.length })
      : (selectedOption?.selectedChildren ?? selectedOption?.children ?? selectedOption?.label)
    : placeholder;

  const displayContent = renderValue
    ? renderValue({
        selectedOption,
        selectedOptions,
        multiple,
        placeholder,
        hasSelectedValue,
      })
    : defaultDisplayContent;

  const generatedId = useId();
  const id = idProp ?? generatedId;
  const innerRef = useRef<HTMLDivElement>(null);
  const fieldRef = useMergedRefs(innerRef, ref);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const focusField = useCallback(() => {
    if (!disabled) (searchInputRef.current ?? innerRef.current)?.focus();
  }, [disabled]);
  const [internalError, setInternalError] = useState<string>();
  const displayError = errorProp ?? internalError;
  const listboxId = `${id}-listbox`;
  const labelId = label ? `${id}-label` : undefined;

  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [focusSource, setFocusSource] = useState<'keyboard' | 'pointer'>('keyboard');
  const hoverOption = (index: number) => {
    setFocusSource('pointer');
    setFocusedIndex(index);
  };
  useFormReset(innerRef, config.form, () => {
    if (valueProp === undefined) setUncontrolledValue(defaultValue ?? (multiple ? [] : null));
    setInternalError(undefined);
    setOpen(false);
    setFocusedIndex(-1);
  });
  const feedback = useFieldFeedback({
    id,
    error: displayError,
    comment,
    placement: 'inside',
    active: open || loading,
    describedBy: config.describedBy,
    paddingLeft: config.helperPadding,
  });

  const dropdownRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLElement | null>>([]);

  const normalizedVisibleOptions = Math.max(1, Math.floor(visibleOptions));
  // Only an estimate for presentation. Actual overflow belongs to the native
  // scrollport, including wrapped labels, group headings and viewport limits.
  const dropdownScrolls = dropdownItems.length > normalizedVisibleOptions;

  const triggerAccessibilityProps = {
    'aria-label': ariaLabel ?? (label ? undefined : placeholder),
    'aria-labelledby': ariaLabel === undefined ? labelId : undefined,
    'aria-haspopup': 'listbox' as const,
    'aria-expanded': open,
    'aria-controls': listboxId,
    'aria-describedby': feedback.describedBy,
    'aria-invalid': !!displayError,
    'aria-disabled': disabled || undefined,
    'aria-required': required || undefined,
  };

  const validateValue = useCallback(
    (v: T | null | T[]): string | undefined => {
      if (required) {
        if (multiple) {
          if (!Array.isArray(v) || v.length === 0) return emptyMessage;
        } else if (v == null || (typeof v === 'string' && !v.trim())) {
          return emptyMessage;
        }
      }

      return validateProp(v);
    },
    [required, emptyMessage, validateProp, multiple],
  );

  const openDropdown = useCallback(() => {
    // `loading` держит список закрытым: варианты ещё едут, и раскрытый пустой список
    // человек прочитает как «выбирать не из чего», а не как «подожди».
    if (disabled || (!search && (loading || dropdownOptions.length === 0))) return;

    setOpen(true);
    setFocusSource('keyboard');
    setFocusedIndex(
      getFocusedOptionIndex(dropdownOptions, multiple, selectedOption, selectedOptions),
    );
  }, [disabled, loading, dropdownOptions, multiple, selectedOption, selectedOptions, search]);

  const closeDropdown = useCallback(
    (shouldValidate = true) => {
      setOpen(false);
      setFocusedIndex(-1);

      if (shouldValidate) {
        setInternalError(validateValue(value));
      }
    },
    [setInternalError, validateValue, value],
  );

  const commitValue = useCallback(
    (nextValue: T | null | T[]) => {
      if (valueProp === undefined) setUncontrolledValue(nextValue);

      onChange(nextValue);
      setInternalError(validateValue(nextValue));
    },
    [onChange, setInternalError, validateValue, valueProp],
  );

  useEffect(() => {
    if (!open || focusedIndex < 0 || focusSource === 'pointer') return;
    const dropdownElement = dropdownRef.current;
    const optionElement = optionRefs.current[focusedIndex];
    if (!dropdownElement || !optionElement) return;
    const reveal = () => {
      if (!dropdownElement.clientHeight) return;
      const viewport = dropdownElement.getBoundingClientRect();
      const option = optionElement.getBoundingClientRect();
      const optionTop = dropdownElement.scrollTop + option.top - viewport.top - dropdownElement.clientTop;
      const optionBottom = optionTop + option.height;
      const visibleTop = dropdownElement.scrollTop;
      const visibleBottom = visibleTop + dropdownElement.clientHeight;
      if (optionTop < visibleTop) dropdownElement.scrollTop = optionTop;
      else if (optionBottom > visibleBottom && option.height <= dropdownElement.clientHeight)
        dropdownElement.scrollTop = optionBottom - dropdownElement.clientHeight;
      else if (optionTop >= visibleBottom) dropdownElement.scrollTop = optionTop;
    };
    reveal();
    // Keyboard reveal must also work when the portal first obtains its size.
    // Once pointer focus takes over, cleanup disconnects this observer.
    const Observer = dropdownElement.ownerDocument.defaultView?.ResizeObserver;
    if (!Observer) return;
    const observer = new Observer(reveal);
    observer.observe(dropdownElement);
    observer.observe(optionElement);
    return () => observer.disconnect();
  }, [open, focusedIndex, focusSource, dropdownOptions.length]);

  useEffect(() => {
    if (!open) return;

    if (!search && (loading || dropdownOptions.length === 0)) {
      setOpen(false);
      setFocusedIndex(-1);
      return;
    }

    setFocusedIndex((currentIndex) => {
      if (currentIndex < 0) return 0;
      return Math.min(currentIndex, dropdownOptions.length - 1);
    });
  }, [dropdownOptions.length, loading, open, search]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        focusField();
        openDropdown();
      } else closeDropdown();
    },
    [focusField, openDropdown, closeDropdown],
  );

  const handleDropdownWheelCapture = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }, []);

  const handleDropdownTouchMoveCapture = useCallback((event: React.TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }, []);

  const handleSelect = useCallback(
    (option: SelectOption<T>) => {
      if (disabled || loading) return;
      if (search) selectedMemory.current = [option, ...selectedOptions.filter(current => !defaultEqual(current.value, option.value))];
      const optionIndex = dropdownOptions.findIndex((current) =>
        defaultEqual(current.value, option.value));
      let next: T | T[] = option.value;
      if (multiple) {
        const alreadySelected = valueArray.includes(option.value);
        next = alreadySelected
          ? valueArray.filter((value) => value !== option.value)
          : [...valueArray, option.value];
      }
      commitValue(next);

      if (closeOnSelect) closeDropdown(false);
      else setFocusedIndex(optionIndex);
    },
    [
      closeDropdown,
      closeOnSelect,
      commitValue,
      disabled,
      dropdownOptions,
      loading,
      multiple,
      valueArray,
      search,
      selectedOptions,
    ],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (disabled || event.defaultPrevented) return;
      if (event.nativeEvent.isComposing) return;
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopPropagation();
        closeDropdown();
        return;
      }
      if (event.key === 'Tab') {
        if (open) closeDropdown();
        return;
      }
      if (search && (event.target as HTMLElement).tagName === 'INPUT' && [' ', 'Home', 'End'].includes(event.key)) return;

      const chooseFocused = () => {
        const option = dropdownOptions[focusedIndex];
        if (option) handleSelect(option);
      };
      const move = (direction: 1 | -1) =>
        setFocusedIndex((current) => moveSelectFocus(current, direction, dropdownOptions.length));
      const activate = () => (open ? chooseFocused() : openDropdown());
      const commands: Record<string, (() => void) | undefined> = {
        Enter: activate,
        ' ': activate,
        ArrowDown: () => (open ? move(1) : openDropdown()),
        ArrowUp: () => (open ? move(-1) : openDropdown()),
        Home: () => (open ? setFocusedIndex(0) : openDropdown()),
        End: open ? () => setFocusedIndex(dropdownOptions.length - 1) : undefined,
      };
      const command = commands[event.key];
      if (!command) return;
      event.preventDefault();
      setFocusSource('keyboard');
      command();
    },
    [closeDropdown, disabled, dropdownOptions, focusedIndex, handleSelect, open, openDropdown, search],
  );

  const optionIndexOf = (option: SelectOption<T>) =>
    dropdownOptions.findIndex((currentOption) => defaultEqual(currentOption.value, option.value));

  const isOptionSelected = (option: SelectOption<T>) =>
    multiple
      ? (valueArray?.includes(option.value) ?? false)
      : defaultEqual(option.value, valueSingle);

  const setOptionRef = (index: number) => (element: HTMLElement | null) => {
    optionRefs.current[index] = element;
  };

  return {
    id,
    value: {
      current: value,
      content: displayContent,
      hasValue: hasSelectedValue,
      selectedOption,
      selectedOptions,
      isSelected: isOptionSelected,
      select: handleSelect,
    },
    feedback: { ...feedback, error: displayError },
    label: { id: labelId, activate: focusField },
    popup: {
      open,
      change: handleOpenChange,
      close: closeDropdown,
      items: dropdownItems,
      options: dropdownOptions,
      ref: dropdownRef,
      scrolls: dropdownScrolls,
      visibleOptions: normalizedVisibleOptions,
      id: listboxId,
      events: {
        onWheelCapture: handleDropdownWheelCapture,
        onTouchMoveCapture: handleDropdownTouchMoveCapture,
      },
    },
    focus: { index: focusedIndex, set: hoverOption, ref: setOptionRef, indexOf: optionIndexOf },
    trigger: { ref: fieldRef, inputRef: searchInputRef, accessibility: triggerAccessibilityProps, onKeyDown: handleKeyDown },
  };
}

export type SelectController<T extends string> = ReturnType<typeof useSelect<T>>;
