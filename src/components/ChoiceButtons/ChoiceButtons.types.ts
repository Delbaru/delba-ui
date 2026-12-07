import type { Channels as MotionChannels, Options as SurfaceMotionOptions } from '#core/Motion';

export interface Item<T extends string = string> {
    value: T;
    label: string;
    description?: string;
    onSelect?: (value: T) => void;
}

export interface Props<T extends string = string>
    {
    frontend?: {
        motion?: Omit<SurfaceMotionOptions, 'animate'> & { animate?: MotionChannels };
    };
    /** Motion channels for the visible desktop track or mobile field. */

    /** Варианты; `as const` сужает `T` до литералов значений. */
    items: readonly Item<T>[];
    /** Имя выбранного значения в FormData. */
    name?: string;
    /** ID формы для выбора, расположенного вне её DOM-поддерева. */
    form?: string;
    /** Выбранное значение. `NoInfer`: `T` выводится только из items, значение мимо вариантов — ошибка типов. */
    value?: NoInfer<T> | null;
    /** Начальный выбор неуправляемого режима; проверяется по items так же, как `value`. */
    defaultValue?: NoInfer<T> | null;
    /** Отключает выбор и исключает значение из FormData. */
    disabled?: boolean;
    /** Обозначает обязательный выбор для доступности и проверки состояния внутри Select. */
    required?: boolean;
    /** Зовётся только с выбранным пунктом — значение здесь всегда есть. */
    onChange?: (value: T, item: Item<T>) => void;
    className?: string;
    item_class_name?: string;
    button_class_name?: string;
    text_class_name?: string;
    info_class_name?: string;
    tooltip_class_name?: string;
}
