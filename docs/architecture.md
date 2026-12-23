# Архитектура Frontend

Актуальный breaking-контракт и границы текущей поставки — [DX v2.1](migration-dx-2.1.md).

`@delba/frontend` владеет UI-примитивами, общими механизмами и проекциями
[визуального конфига](configuration.md). Приложение владеет темой, D-ролями,
композицией экранов, данными, командами и правами. Потребитель обращается
к публичным входам пакета. Библиотека не импортирует исходники приложения.

## Композиция и оформление

Составной компонент использует существующие примитивы: например, Section —
`Flex as="section"`, ScrollArea — Flex с настройкой прокрутки. Нативный DOM
остаётся у владельца базового элемента или специального платформенного механизма.
Не повторяй в составном компоненте motion, refs и события уже готового примитива.

Композиция видна в JSX. Примитив предоставляет React API и DOM ref,
D-компонент задаёт проектную роль и пресеты, экран соединяет самостоятельные виджеты.
Выделяй именованные части по их ответственности. Локальное состояние остаётся
у владельца, пользовательские handlers и refs составляются с внутренними.
Обработчик учитывает `defaultPrevented` при выполнении собственного действия.

Поддержанные геометрию, раскладку, типографику, цвет, фон и рамки задавай
props или пресетом. Сверяй API и DOM, который получает результат.
Общие layout-словари и типы потока принадлежат `core/layout/flow.ts`: из них
компоненты получают допустимые значения, а существующий registry — CSS.
Типы Preset выводятся из зарегистрированных визуальных ключей вместо ручного
параллельного списка. Button определяет фактические disabled/pending от
существующего Action до разрешения визуальных пресетов; custom state loading
и native disabled получают те же состояния, что и интерактивный host.

Preset — типизированные визуальные props и states; его значения применяются
как defaults, явные props экземпляра имеют приоритет. Данные, refs, native
attributes и handlers передаёт вызов. Общий preset runtime принадлежит Frontend;
потребитель не собирает второй skin engine.
Сборка использует существующий `tools/utilities`: общий нормализатор Preset
форматирует декларации один раз, совпадающие нижние tiers не дублируются,
а одинаковые responsive bands представляются одной логической записью.
Статически найденные визуальные группы проецируются в детерминированные
CSS-классы и ограниченный manifest. Значения групп в stylesheet общие для
всех экземпляров; совпадение допускается только по полному содержимому слотов,
не по hash, имени preset или mutable object identity. Общий emitter сохраняет
порядок конфликтующих деклараций, уровней, native states и field destination.
Единственный compiler выпускает три global CSS из общего
`responsiveMedia(settings.responsive)`. Общий `du.g.css` владеет семью
field typography properties и их transport tokens для обоих корней PC/PS;
`dpu.g.css` содержит оставшуюся canonical matrix, `dpc.g.css` — оставшиеся
статические component programs. Один native CSS nesting parent на tier
выносит общий state predicate из leaf-селекторов. Parent — один compound
с собственным versioned корнем и нулевой specificity состояния, не список селекторов.
Малые `du.g.module.css`/`dpc.g.module.css` дают только локальные Version/Fallback
proofs, без CSS imports. JS-владельцы `Preset.ts` и `ComponentStyles.generated.ts`
сначала импортируют общий global `du.g.css`, затем соответствующий global remainder.
Импорт global CSS через CSS Module запрещён: Next локализует и его селекторы.
Единственный typography owner сохраняет порядок равных по специфичности
публичных RichText rules и при смешанном импорте pure helper с компонентами.
Фильтрация готовых whole blocks выполняется после полной band compression,
без повторной группировки или изменения исходного порядка. Canonical и component
корни различаются; resolver нормализует оба назначения при повторной композиции,
чтобы два stylesheet не активировались одновременно на одной поверхности.
Три явно проверенные фазы cascade dependencies группируют независимые
свойства по band. Неизвестная schema возвращает исходный property order.
Одинаковые selectors объединяются при сохранении порядка каждого свойства;
цикл оставляет исходные правила. Program classes используют 48-bit base64url
ID и короткий namespace. Manifest хранит компактные lane keys, общие карты
props/states и точные остаточные программы для наблюдаемых overrides
типографики. Runtime после admission может заменить точный набор delivery
classes одной равноспецифичной альтернативой из того же generated CSS/manifest.
Aliases ограничены бюджетом; неизвестный набор сохраняет исходные tokens,
значения runtime не сериализуются в CSS. Dynamic marker namespace сокращена,
выбирается по фактическому CSS Module export; lane identity сохранена.
Никаких предположений о произвольных runtime values.
В canonical-доставке сохраняются все fallback lanes. В отдельно включаемой
component-доставке универсальная матрица заменяется CSS полного выбранного
плана. Field typography остаётся у общего исходного CSS owner из-за равной
специфичности публичных RichText preview rules; остальная независимая группа
сохраняет полный порядок compiled и fallback declarations в ресурсе.
Next разворачивает nesting согласно browser contract; delivered CSS и
стоимость CSSOM требуют измерения для обоих путей.
Приёмка итогового CSS и альтернативы описаны в
[Preset CSS: архитектурное решение и приёмка](preset-css-acceptance.md).
Неизвестные, некомпилируемые и действительно динамические значения используют
прежние переменные; составные повторно разрешённые поверхности сохраняют слоты.
В component-режиме Next-адаптер `PresetStyles` владеет request-scoped SSR
коллекцией и временем жизни CSS в браузере. Произвольные runtime values в
правила не сериализуются. Новый генератор и layout-обёртки не добавлены;
публичный pure helper сохраняет прежний вызов и собственный полный CSS.
Условия включения — [configuration](configuration.md); исполняемая приёмка
новой архитектуры пока открыта.
`Text.rows` принадлежит clamp, а не Grid; одинаковые clamp 1–8 имеют класс.
Статические props по возможности не порождают inline-style. Динамические
измерения, пользовательские размеры, позиционирование и motion остаются
допустимыми исключениями. Не удалять явный style или нативные utility
classes до доказательства эквивалентности их контрактов.

SCSS подходит для отсутствующего API и обоснованной сложной специфики.
Собственные селекторы вкладывай под корнем владельца по реальной DOM-иерархии.
Порталы и DOM чужих компонентов используют классы и props их владельцев.

Слой `frontend.base` задаёт низкоприоритетные стили document и нативных элементов.
`frontend.components`, `frontend.utilities` и `frontend.states` разделяют оформление компонентов,
props и состояния. Части используют общий рецепт ядра, если решают ту же задачу.
Runtime CSS компонента находится в его `*.module.scss`. Общие Sass-миксины
предоставляют рецепты, а глобальный CSS содержит тему, слои, utilities и правила
платформы, например document, scrollbar и snapshots переходов.
Для произвольных значений используй документированные props, inline style или
статическую карту. Динамически построенное имя utility-класса может отсутствовать
в извлекаемом CSS. Длины и адаптивность описывает [конфиг](configuration.md).
Состав файлов компонента — [разработка](development.md).

Простая D-роль по умолчанию содержит TSX/module.scss/index.ts. Небольшие типы и
до шести локальных визуальных пресетов находятся в TSX на уровне модуля:
прямые поля каждого пресета, без common/sizes/AXES/SCALES/skin boilerplate.
Составной пресет содержит смысловые слоты `button`/`icon`/`text`; часть получает
defaults слота, затем overrides, и может выбрать именованный пресет родителя.
Существенные части имеют свои стили. JSX остаётся в return; механизмы состояния,
клавиатуры и DOM lifecycle принадлежат библиотеке.

Именованные роли typography определяет конфиг приложения. Text выбирает роль
через `font`, как и native controls; свойства размера, веса и
межстрочного интервала не копируются в проектные пресеты. OS выводит авторский
текст через DText со скалярным variant h1/h2/h3/p1/p2/p3; этот словарь и семейство
DButton описаны в архитектуре приложения и не добавляют продуктовых ролей в
общий runtime Frontend.

## Публичные механизмы

У общей механики один владелец и основной публичный вход. Существующие
публичные вызовы используют тот же механизм. Провайдер, контроллер или hook
хранит состояние экземпляра в своей области. Общий runtime registry для
подключения механизмов не требуется. Дочерние узлы получают узкий контракт
через props или ограниченный контекст. Ключи, команды и данные передаёт приложение.

| Механизм | Публичное применение |
| --- | --- |
| Popup | `frontend.popup.use` собирает tooltip/menu/context для поддерживающих их компонентов. Dropdown владеет позиционированием и площадкой. ContextPopup принимает точку и opener. Клавиатура, dismiss и возврат фокуса действуют и через порталы. Ссылки и submit сохраняют штатное действие. |
| Form | `frontend.form.draft.use` owns generic transaction-external drafts; `frontend.form.use` создаёт controller, `frontend.form.field.use` читает состояние поля в этой форме. Refresh сохраняет dirty, submit фиксирует отправленный snapshot. Ошибка сохраняет правки для повтора. `draftKeys` перечисляет живые entries владельца; `discardDraft(key)` адресно удаляет draft отозванного ресурса, включая File references, и блокирует его поздние callbacks, сохраняя другие entries. Очистка работает при disabled; доступ определяет продукт. Нативная форма сохраняет `name`, FormData, reset и единый submit. |
| Edit | `frontend.edit.use` ведёт черновик, фокус, клавиатуру и асинхронный commit. Ошибка оставляет ввод для повтора. `continueOnEnter` вместе с `resetOnCommit` сразу очищает поле после Enter для следующего ввода; immutable `submissions` выполняются последовательно, failed snapshot можно вернуть через `restoreSubmission(id)` в пустой draft без автоматического retry. Это локальные неподтверждённые операции, не предметные DTO. Повторный Enter пустого поля не пишет; blur/явный commit сохраняют обычную семантику. Пустое продолжаемое создание не держит guard; pending/failed snapshots держат. `frontend.edit.activity.use(scope)` собирает активность редакторов для guard владельца. |
| Action | `frontend.action.use` управляет вызовом и pending. ActionInvocationProvider задаёт обработку ошибок и отмены. Нативный submit и прикладное действие исполняют команду один раз на намерение. |
| Async | `frontend.async.use` адаптирует источник данных. Модель различает loading, empty и error. Проверяется наличие ошибки, включая falsy payload. Запрос и его отмена принадлежат потребителю. |
| Collection | `frontend.collection.define` задаёт имя и стабильные ключи. `frontend.collection.use` принимает управляемый `value` или начальный `defaultValue` и сообщает изменения через `onValueChange`. `frontend.collection.item.use` читает состояние в области коллекции. |
| Range check | `frontend.collection.check.use` управляет Shift-диапазоном для нативных checkbox, передаёт подходящие изменяемые строки в `onChange` и отслеживает `busy`. Вызов задаёт правила изменения и запись. |
| Calendar | `frontend.calendar.use` возвращает дни, недели, данные по датам, видимый месяц, выбор и навигацию фокуса. Разметка принадлежит вызывающему компоненту. |
| Duration | `frontend.duration.use({ value, onChange, maxMinutes, disabled, scope })` ведёт числовые черновики часов/минут, границы, клавиатуру и wheel. Возвращает hoursProps/minutesProps и rootRef; разметка и подписи принадлежат потребителю. |
| Disclosure | `frontend.disclosure.define` задаёт defaults и навигацию, `frontend.disclosure.use` создаёт controller. Flex передаёт его детям пропом `frontend.disclosure`; `frontend.disclosure.item.use` собирает trigger, heading и panel. Accordion и Accordion.Item используют этот механизм. |
| Navigation | `frontend.navigation.guard` owns mounted dirty-editor admission and unload; `frontend.navigation.use` сохраняет keyboard traversal. `frontend.navigation.define` объявляет workspace state; `frontend.navigation(id).use()` читает ближайший экземпляр и возвращает `set(patch)` с исходом перехода. Host задаёт session/window scope, policy, guards и URL bridge. |
| Layout | `frontend.layout.Scope` объявляет области один раз у host. `frontend.layout(id).use()` получает тот же controller: контейнерные ограничения, resize, responsive geometry, preferences и focus. Открытие контролирует принятая навигация, отдельного open store нет. |
| Element | `frontend.element.use` собирает refs, слои событий, стили и motion для `HTMLElement` или `SVGElement`. `useInteractiveElement` добавляет выбор HTML-хоста, ссылки, prefetch, ARIA и подключает готовые обработчики Popup. |
| Scroll | Flex `frontend.scroll` оформляет область прокрутки. Пресет `smooth` подключает плавную прокрутку окна (`target: 'window'`) или вертикального контейнера (`target: 'self'`). `frontend.scroll.smooth.use` даёт команды внутри этой области. `frontend.scroll.feed.use` обслуживает историю: follow конца, deep-link anchor и сохранение видимого элемента при явной подгрузке, автоматическом обновлении старых страниц и позднем media layout. Новый жест отменяет старую коррекцию; SDK не получает DOM callbacks. |
| Collapse | `frontend.collapse.use` возвращает trigger, настройки панели и controls. Компоненты используют общий DOM-механизм раскрытия, включая focus, скрытых детей и смену направления при прерывании. |

TSX показывает композицию. Модель, когда она нужна, собирает props, состояние
и предметную семантику контрола. ElementFrame управляет collapse и соседним
popup. ElementScope передаёт form, collection, disclosure и smooth controller
детям без нового DOM-узла. Selected относится к Collection, pending — к Action. Disabled
остаётся состоянием нативного контрола и учитывает ограничения Action.

Flex подключает Popup к общей поверхности FlexSurface. Dropdown использует
FlexSurface для корня, панели и подложки со своими правилами раскрытия.
FlexSurface владеет единственным DOM-шаблоном, пресетами и базовыми стилями
Flex. Tooltip использует Element для refs и стилей. Element принимает готовое
связывание Popup, поэтому поверхности могут строиться поверх ядра Element.

Popup `menu` использует click или hover. Keyboard-open переводит фокус в панель,
Escape возвращает его opener. Touch long-press контекстного меню отменяется
при движении пальца сверх порога, раннем `pointerup` или `pointercancel`.
Публичный `beginPointerGesture` управляет pointer capture и очисткой listeners
в сценариях drag.

## Движение и первый показ

Общий формат `MotionChannels` задаёт каналы `appearance`, `hover`, `idle`
и `change`. Тип `animate` конкретного компонента задаёт поддержанные
каналы, эффекты и сочетания. Общие эффекты принадлежат `core/Motion`.

| Канал | Назначение |
| --- | --- |
| `appearance` | Первый показ через `when: 'load'` или `'inView'`. Modal и Dropdown также принимают `when: 'open'`. |
| `hover` | Реакция на указатель и клавиатурный фокус. Transform и rise доступны в типах подходящих поверхностей. |
| `idle` | Эффект в покое, например glow или контурный trace GradientBorder. |
| `change` | Смена контента, источника, раскладки или страницы. Триггер задаёт сам компонент. |

Эффекты используют существующий HTML- или SVG-узел либо предназначенный для
эффекта frame. Для Img, Video и нативного SVG учитывай в типах свойства
реального узла, границы клипа и доступное оформление.
Когда два эффекта управляют одним CSS-свойством или слотом содержимого,
допустимое сочетание задаёт тип компонента. См. [примеры и исключения](components.md#анимация-компонентов).

CSS и JS используют timing/easing одного конфига. SSR сохраняет
полезный первый HTML, смена состояния сохраняет фокус, отмена учитывает последний
запрос. Используй общие root/observers для reveal, parallax и perspective.
Учитывай reduced motion и освобождай listeners, таймеры и кадры после завершения.

Измерение переполнения текста и CSS-margin непрерывного motion не выполняется
в callback ref или синхронном layout effect. Общая очередь layout reads
принадлежит DOM document: чтения одного кадра идут до публикаций. Если измерение требует сброса
высоты (Edit и auto_grow Textarea), все подготовительные записи выполняются перед всеми
чтениями. Скрытые Surface не измеряются; при reveal повторяют измерение, а нулевой
scrollHeight не заменяет последнюю измеренную высоту. Переполнение отключает
наблюдателей на скрытой Surface и подключает заново при reveal; native hidden
ancestor и скрытый document также не допускают чтения геометрии. Переполнение
инвалидируется изменением native value, DOM, геометрии, шрифтов и возвратом
видимости; отцепленный target не публикует результат. Motion использует
IntersectionObserver по document и margin, сохраняя scoped CSS overrides;
отдельные окна не разделяют observer. Dropdown читает геометрию только в
открытом состоянии; portal positioning остаётся у floating owner.

Host может подключить `pageReadyScript` из `@delba/frontend/startup` в head перед
body с нужным CSP nonce. Скрипт ждёт layout шрифтов и освобождает страницу по
таймауту (по умолчанию 3000 мс). Без JS контент виден. Для этого bootstrap
используй `suppressHydrationWarning` на document element.

## Карта публичных механизмов

- `src/frontend.ts` собирает именованные механизмы. `src/client/Controls.ts` связывает типы и вызовы полей, календаря, раскрытия и выбора. `Feedback.ts` задаёт имена для popup, async и toast. Прокрутка принадлежит `Scroll.ts`.
- `src/client/Surface.ts` владеет единственной декларацией `frontend.surface` для полного и облегчённого входа. Формы и действия в обоих входах используют `client/Frontend.ts`. Обратные ссылки на публичный реестр Layout и Navigation остаются типовыми.
- `Flex` связывает публичные настройки Popup с `FlexSurface`. Внутри Dropdown используется та же поверхность. Фокус, нативные события, движение и ref проходят через один Element.
- В полях разнесены правила значения, привязка формы, нативные атрибуты и JSX. Общие правила сценария описываются один раз у владельца. Ввод с клавиатуры, смена области и снятие подписок проверяются в обеих точках входа.

## Границы импорта

Внутри Frontend используй `#core` и `#core/<Feature>` для ядра, `#frontend` для
общих механизмов и `#icons/*` для ресурсов. `#components` собирает базовые
примитивы для составного UI. Flex и Button берут свои зависимости из адресных
модулей, чтобы базовый barrel оставался однонаправленным. Приложения используют
публичные входы `@delba/frontend`.

| Вход | Назначение |
| --- | --- |
| `@delba/frontend` | React-компоненты, `frontend`, hooks и публичные utilities; включает стили |
| `@delba/frontend/carousel`, `@delba/frontend/phone-field` | Выделенные React-входы со стилями пакета |
| `@delba/frontend/calendar` | Расчёты дат, сетки, диапазонов и группировки без React и CSS |
| `@delba/frontend/navigation` | Чистые navigation definitions и codec metadata для author config; без React, CSS и I/O |
| `@delba/frontend/layout` | Scoped Layout controller и публичный type-only LayoutRegistry для типизированных областей продукта |
| `@delba/frontend/config`, `@delba/frontend/theme` | Авторская схема и типизированные селекторы темы |
| `@delba/frontend/skin/effects` | Общие Sass-эффекты и словари темы; второй runtime пресетов удалён |
| `@delba/frontend/client` | React mechanisms for drafts, forms, command admission and navigation guards without component CSS or editor imports |
| `@delba/frontend/rich-text`, `@delba/frontend/validation`, `@delba/frontend/url` | Роли, санитайзер, валидация и URL helpers для сценариев без React UI |
| `@delba/frontend/motion`, `@delba/frontend/startup` | Motion config/easing и bootstrap первого показа |
| `@delba/frontend/icons/controls/*` | Общие SVG-файлы контролов |
| `@delba/frontend/styles.scss`, `@delba/frontend/theme.css` | Публичные стили для native hosts |
| `@delba/frontend/next`, `@delba/frontend/next-env`, `@delba/frontend/module` | Native Next adapter, проекция ENV и module actions |
| `@delba/frontend/verify` | Явные Node helpers проверки; форматирование через Prettier удалено |

Sass-входы `@delba/frontend/skin-states` и `@delba/frontend/mixins` разрешаются
через `sassOptions.loadPaths` в `withFrontend`. Состав package exports указан
в [package.json](../package.json). React API — в [каталоге](components.md).
