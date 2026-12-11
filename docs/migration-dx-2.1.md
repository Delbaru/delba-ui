# Frontend: миграция DX v2.1

Исторический ledger; прежние разрешения, ветки и результаты ниже не являются
действующими полномочиями или доказательством API иной ревизии.

Текущая локальная интеграция CMS/main/stash поверх `5a20e8d` описана в
[ledger консолидации](consolidation-dx-2.1.md); приёмка ниже историческая.

## Граница и состояние

Поручение владельца от 04.12.2026: завершить связанный архитектурный пакет
в существующем `work/refactor` на базе
`84d5dcb50032d4b4a64071080c8c13a9ce3849de`. Приложенный
`delba-frontend-foundation.patch` принят как исходная заготовка, а не эталон.
Сохранены ограничения: код внешних потребителей, их lockfiles, gitlinks, Фонд,
публикация и deployment не входят в пакет. Никакого параллельного legacy API.

Связанный пакет исходников и документации завершён, независимое source-review
и исполняемая приёмка выполнены 04.12.2026. Изменения находятся в рабочем дереве
без commit/push. Исторические результаты
в development/preset-css-acceptance относятся к указанным там ревизиям и не
подтверждают новую версию. Канонический checkpoint находится вне Git:
`frontend-dx-20261204` в Delba plans.

## Публичный контракт

Компоненты остаются именованными exports. Механизмы и типы доступны через
единственный namespace `frontend`; namespace не создаёт вторых исполнителей.
Типы объявляет owning-модуль, type-only namespaces не создают объектов runtime.

```tsx
import { frontend, Button, Flex, Icon } from '@delba/frontend';

const presets = {
    primary: {
        h: 32,
        p: [[4, 12], [4, 12], [4, 12]],
        r: 8,
        gap: 8,
        bg: 'var(--primary)',
        color: 'var(--primary-foreground)',
        font: 'body',
        states: {
            hover: { bg: 'var(--primary-hover)' },
            disabled: { opacity: 0.4 },
        },
    },
} satisfies frontend.preset.Map<frontend.button.Props>;

export function Save({ save }: { save: () => Promise<void> }) {
    const action = frontend.action.use({ action: save });

    return (
        <Flex
            dir="row"
            gap={8}
            align="center"
        >
            <Button
                preset={presets.primary}
                frontend={{ action: { preset: 'default', controller: action } }}
            >
                <Icon
                    name="save"
                    w={16}
                    h={16}
                    aria-hidden="true"
                />
                Сохранить
            </Button>
        </Flex>
    );
}
```

Глиф `save` в примере должен быть зарегистрирован приложением через
`frontend.icon.register` в существующем SSR-реестре. Библиотека не предполагает
наличие проектного набора иконок. Пресеты с продуктовой геометрией принадлежат
проектным D-ролям; пример показывает код потребителя, а не defaults Button.

## Замены

| Раньше | Канонический контракт |
| --- | --- |
| `ui` и JSX `ui` | `frontend` и JSX `frontend` |
| `ButtonProps`, `IconProps`, `FlexProps` | `frontend.button.Props`, `frontend.icon.Props`, `frontend.flex.Props` |
| `BoxLayoutProps` | `frontend.layout.box.Props` |
| Повторные unions потока | `frontend.layout.flow.Props` и словари владельца |
| `ButtonPresets` и аналоги | `frontend.preset.Map<frontend.button.Props>` и соответствующий owner |
| `minW`, `maxH`, `rowGap` | `min_w`, `max_h`, `row_gap` |
| `fontSize`, `textAlign`, `overflowX` | `font_size`, `text_align`, `overflow_x` |
| `borderW`, `borderS`, `borderC` | `border_width`, `border_style`, `border_color` |
| `alignItems`, `justifyContent` | `align`, `justify` |
| `aspectRatio` | `ratio` |
| `row-reverse`, `inline-flex` в визуальном DSL | `row_reverse`, `inline_flex` |
| Типографические синонимы `variant`/`text` | `font` |
| Независимые root motion/collapse props | `frontend.motion` / `frontend.collapse` у реального DOM-владельца |
| Неявная managed-операция из `onClick` | Нативный callback либо явный `frontend.action` |
| Встроенные product variants/sizes шести примитивов | Типизированные визуальные presets проекта |
| `@delba/frontend/prettier`, module `format` | Удалены; остаются TypeScript и архитектурные проверки |

React/HTML events и attrs, native CSS в `style`, SVG и внешние контракты сохраняют
свои имена. Например, `onClick`, `aria-label`, `style={{ fontSize: 16 }}` и
нативное SVG `strokeWidth` не являются визуальным DSL Frontend.

## Владельцы и сохраняемые гарантии

Layout-словари питают типы компонентов и существующий CSS registry. Preset
выводит визуальные ключи из того же источника, сохраняет root/field destinations,
RPX, responsive-тройки, каскад состояний и приоритет явного prop. Визуальный
preset не содержит обработчиков, refs, данных и команд.

Button получает pending/disabled от существующего Action до визуального
разрешения. Производное состояние передаётся отдельно от авторских props.
Статическая поверхность без визуального custom state сохраняет prepared
admission; наличие состояния само по себе не должно отменять оптимизацию.

Нативные callbacks не создают managed admission/settlement. Явный Action
сохраняет pending, блокировку повторного исполнения, scope, отказ и settlement.
Form остаётся владельцем native submit и валидации. Collapse, Popup и Motion
сохраняют один executor, controlled state, focus и cleanup.

Существующие Surface visibility, retained dropdown content, общая очередь
layout reads, пакетный reset высоты, CSS version fencing и SSR registry
подлежат регрессионной приёмке. Новая форма API не является доказательством
сохранения этих гарантий.

## Внешние потребители

Исследованы OS DButton/DIcon и их предметные presets. OS и другие приложения
потребляют прежние flat types, `ui` и camelCase props; их миграция потребует
отдельного изменения исходников и точного pin. В этой задаче эти файлы и pins
не изменяются. Полная совместимость новой breaking-версии с прежним consumer
кодом не заявляется. Исполняемая приёмка библиотеки не заменяет последующую
приёмку OS на новом API.

## Приёмка 04.12.2026

Проверки запускались после готовности связанного пакета и независимых source reviews.
Общий TypeScript gate прошёл, включая отрицательные публичные контракты и
повторную генерацию library settings после изолированного Next fixture.
Архитектурный checker: 0 ошибок, 53 предупреждения о длине связных файлов;
границы импортов: PASS; строгий договор темы: 91/91; `git diff --check`: PASS.

Библиотечная приёмка: 1009 tests, 1009 passed, 0 failed, 0 skipped.
Первый прогон выявил шесть отказов в мигрируемых test sources: прежний `text`
utility, ожидание читаемого имени вместо безопасного hash, неоднозначный prefix
классов, устаревшее владение global CSS import и неверный native computed-style
mock. Причины исправлены, адресные повторы и recorded failed-case gate прошли.
Runtime/generator не ослаблялись ради прежних ожиданий. Действующие проверки
покрывают Surface admission, retained content, очередь layout reads, Textarea,
Action/Form settlement, Popup/Collapse/Motion и SSR/hydration реестра иконок.

Дополнительно собран изолированный реальный consumer публичного `@delba/frontend`:
Next 16.4.6, Webpack production build, synthetic data, без установки зависимостей.
Генератор подтвердил `requested=surface`, `mode=surface`, без fallback.
В Chrome проверены actual CSS assets (200), три request-scoped style resources,
SSR circle до гидратации и отсутствие запроса named glyph по URL. Computed styles:
min-width 320/280/240 px на viewport 1920/900/390, высота 40 px, padding 8px 16px,
radius 8px, row-reverse; явный h1 font-size 28px перекрывает typography preset.
Для selector proof fixture фиксирует `--rpx:1px`; это не измерение fluid scale OS.
Нейтральная Button имеет padding 0 и прозрачный фон. Проверены native click,
редактирование Input, Checkbox через видимую метку, hover, unmount/remount.
Double click дал один settlement: pending/disabled/opacity 0.4, затем idle.
Desktop/mobile screenshots просмотрены; на 390px горизонтального overflow нет.
После mobile reload console errors/warnings отсутствуют, hydration errors не наблюдались.
Первое открытие содержало один неатрибутированный resource 404; отказов stylesheet
или named icon не было. Отдельная приёмка Turbopack и самого OS не проводилась.

Evidence и воспроизводимый fixture сохранены вне Git в
`C:/Users/Delba Main/.delba/tasks/frontend-dx-20261204/`:
`typecheck-final.log`, `architecture-final.log`, `boundary.log`, `tokens.log`,
`library-tests.log`, `library-retry.log`, `next-build.log`, `next-fixture/`.
Собственные Chrome и preview остановлены, временная запись Launcher снята.
Удаление disposable `.next` отклонено автоматической проверкой (`blocked by policy`);
каталог остался вне Git. Library generated projections восстановлены штатной
генерацией, вручную не редактировались.

Финальная граница: Frontend `work/refactor`, HEAD `84d5dcb`; gitlink родителя
до/после тот же. Исходный WIP трёх файлов OS сохранён, Фонд чистый, lockfiles
и pins не менялись. Производительность реального OS повторно не измерялась;
приёмка гарантирует библиотечные регрессии в указанном охвате, а не новые метрики OS.
