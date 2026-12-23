import type React from 'react';
import type { Responsive, Transition } from '#core';
import type { CollapseHandle } from '../../hooks/useCollapseMotion';
import type { CollapseControls } from '../../hooks/useCollapseControls';

export interface CollapseWrapProps {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    ref?: React.Ref<CollapseControls> | React.Ref<CollapseHandle>;
    as?: 'div' | 'span';
    inline?: boolean;
    /** Class of the existing motion wrapper; does not add another DOM node. */
    className?: string;
    axis?: 'row' | 'column';
    gap?: Responsive<number>;
    gapSide?: 'start' | 'end';
    fade?: boolean;
    animated?: boolean;
    overflowVisibleWhenOpen?: boolean;
    appear?: boolean;
    clip?: boolean;
    /** Keep the collapsing surface in a horizontal row. */
    horizontalContent?: boolean;
    keepMounted?: boolean;
    onFound?: () => void;
    onEnd?: () => void;
    onTransition?: (transition: Transition) => void;
    handleRef?: React.Ref<CollapseHandle>;
    children: React.ReactNode;
}

/** Общий короткий договор для сворачивания целого компонента. */
export interface CollapseSettings {
    /** Set false to settle immediately while retaining collapse focus/hidden behavior. */
    animated?: boolean;
    /** Команды show/hide/toggle; DOM ref компонента остаётся отдельным. */
    ref?: React.Ref<CollapseControls> | React.Ref<CollapseHandle>;
    /** Запрос изменения состояния. В управляемом режиме владелец должен принять его через open. */
    onOpenChange?: (open: boolean) => void;
    /** Сохранять закрытое содержимое в DOM, недоступным для фокуса. */
    keepMounted?: boolean;
    /** Вызывается при находке браузерным поиском. */
    onFound?: () => void;
    /** Завершение раскрытия или закрытия. */
    onEnd?: () => void;
    /** Начавшийся переход для композиции. */
    onTransition?: (transition: Transition) => void;
    /** Снять обрезку после раскрытия для вложенных панелей. */
    overflowVisibleWhenOpen?: boolean;
    /** Анимировать изначально открытый компонент. */
    appear?: boolean;
    /** Зазор перед открытым компонентом, [desktop, mobile, tablet]. */
    gap?: Responsive<number>;
    /** С какой стороны содержимого находится зазор. */
    gapSide?: 'start' | 'end';
    /** Менять прозрачность вместе с высотой. */
    fade?: boolean;
    /** Ось: `row` сворачивает высоту, `column` — ширину. */
    axis?: 'row' | 'column';
}

/** Управляемое состояние либо начальное состояние; два владельца одновременно запрещены. */
export type CollapseOptions = CollapseSettings & ({ open: boolean; defaultOpen?: never } | { open?: never; defaultOpen: boolean });
