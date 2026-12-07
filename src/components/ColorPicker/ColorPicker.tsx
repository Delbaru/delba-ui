'use client';

import { useState } from 'react';
import { classes as cx } from '#core';
import { Button, type Props as ButtonProps } from '../Button';
import { Dropdown, type PanelOptions as DropdownPanelOptions } from '../Dropdown';
import { Flex } from '../Flex';
import { Input, type Props as InputProps } from '../Input';
import styles from './ColorPicker.module.scss';

const defaultPalette = [
    '#2563EB', '#0891B2', '#059669', '#65A30D', '#CA8A04', '#EA580C',
    '#DC2626', '#DB2777', '#9333EA', '#4F46E5', '#64748B', '#111827',
] as const;

const defaultLabels = {
    hex: 'HEX color',
    apply: 'Apply',
    clear: 'Default color',
    empty: 'Choose color',
    cancel: 'Cancel',
    invalid: 'Use #RRGGBB',
};

type ButtonAppearance = Pick<ButtonProps,
    'preset' | 'states' | 'className' | 'style' | 'font' | 'w' | 'h' | 'p' | 'r' |
    'bg' | 'color' | 'border_width' | 'border_style' | 'border_color'>;

export interface Props {
    /** Controlled sRGB color in #RRGGBB notation; null selects the caller's default. */
    value: string | null;
    onChange: (value: string | null) => void;
    ariaLabel: string;
    disabled?: boolean;
    /** Show the nullable default/reset action. Defaults to true. */
    allowClear?: boolean;
    /** Fixed suggestions; invalid entries are ignored. Arbitrary HEX remains available. */
    palette?: readonly string[];
    labels?: Partial<typeof defaultLabels>;
    button?: ButtonAppearance;
    swatch?: ButtonAppearance;
    action?: ButtonAppearance;
    input?: Pick<InputProps, 'preset' | 'font' | 'h' | 'p' | 'r' | 'bg' | 'color' | 'border_width' | 'border_style' | 'border_color'>;
    panel?: DropdownPanelOptions;
    className?: string;
}

function colorValue(value: string) {
    return /^#[\da-f]{6}$/i.test(value.trim()) ? value.trim().toUpperCase() : null;
}

/** Palette and explicit HEX commit share the existing Dropdown focus/dismiss owner. */
export function ColorPicker({
    value,
    onChange,
    ariaLabel,
    disabled = false,
    allowClear = true,
    palette = defaultPalette,
    labels,
    button,
    swatch,
    action,
    input,
    panel,
    className,
}: Props) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(value ?? '');
    const words = { ...defaultLabels, ...labels };
    const selected = value ? colorValue(value) : null;
    const hex = colorValue(draft);
    const colors = [...new Set(palette.map(colorValue).filter((color): color is string => color !== null))];
    const changeOpen = (next: boolean) => {
        if (next) setDraft(value ?? '');
        setOpen(next);
    };
    const commit = (next: string | null) => {
        if (disabled || (next === null && !allowClear)) return;
        onChange(next);
        setOpen(false);
    };

    return (
        <Dropdown
            className={cx(styles.ColorPicker, className)}
            open={open}
            onOpenChange={changeOpen}
            keyboard="content"
            initialFocus="first"
            trigger={(
                <Button
                    w={32}
                    h={32}
                    p={4}
                    r={4}
                    border_width={1}
                    border_style="solid"
                    border_color="var(--line)"
                    bg="var(--surface)"
                    {...button}
                    type="button"
                    disabled={disabled}
                    aria-label={`${ariaLabel}: ${selected ?? words.empty}`}
                    aria-haspopup="dialog"
                >
                    <Flex
                        w="100%"
                        h="100%"
                        r={4}
                        bg={selected ?? 'var(--surface)'}
                        border_width={1}
                        border_style="solid"
                        border_color="var(--line)"
                        aria-hidden
                    />
                </Button>
            )}
            panel={{
                portal: true,
                keepMounted: false,
                strategy: 'fixed',
                offset: 4,
                display: 'flex',
                dir: 'column',
                gap: 12,
                w: 256,
                max_w: 'calc(100vw - 16 * var(--rpx))',
                max_h: 'var(--floating-available, calc(100dvh - 16 * var(--rpx)))',
                overflow_y: 'auto',
                p: 12,
                r: 8,
                bg: 'var(--surface)',
                border_width: 1,
                border_style: 'solid',
                border_color: 'var(--line)',
                ...panel,
                role: 'dialog',
                'aria-label': ariaLabel,
            }}
        >
            <Flex
                gap={8}
                wrap="wrap"
                role="group"
                aria-label={ariaLabel}
            >
                {colors.map(color => (
                    <Button
                        key={color}
                        w={28}
                        h={28}
                        r={4}
                        p={0}
                        border_style="solid"
                        {...swatch}
                        type="button"
                        bg={color}
                        border_width={selected === color ? 4 : 1}
                        border_color={selected === color ? 'var(--text)' : 'var(--line)'}
                        disabled={disabled}
                        aria-label={color}
                        aria-pressed={selected === color}
                        active={selected === color}
                        onClick={() => commit(color)}
                    />
                ))}
            </Flex>
            <Input
                h={32}
                w="100%"
                font="body"
                {...input}
                type="text"
                aria-label={words.hex}
                placeholder="#RRGGBB"
                maxLength={7}
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                value={draft}
                error={draft && !hex ? words.invalid : undefined}
                error_placement="below"
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (hex) commit(hex);
                }}
            />
            <Flex
                gap={8}
                wrap="wrap"
            >
                {allowClear && <Button
                    font="body"
                    {...action}
                    type="button"
                    disabled={disabled}
                    onClick={() => commit(null)}
                >
                    {words.clear}
                </Button>}
                <Button
                    font="body"
                    {...action}
                    type="button"
                    onClick={() => setOpen(false)}
                >
                    {words.cancel}
                </Button>
                <Button
                    font="body"
                    {...action}
                    type="button"
                    disabled={disabled || !hex}
                    onClick={() => { if (hex) commit(hex); }}
                >
                    {words.apply}
                </Button>
            </Flex>
        </Dropdown>
    );
}
