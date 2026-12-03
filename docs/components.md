# Публичные компоненты

Импортируй из `@delba/frontend`, если в строке не указан выделенный вход. Полные
типы и JSDoc принадлежат публичным экспортам [src/index.ts](../src/index.ts) и
[выделенным entrypoints](architecture.md#границы-импорта). Проектные экраны
сначала используют свои D-роли и пресеты. Указанные примеры описывают публичный API.

## Workspace Navigation и Layout

В E1 от 29.11.2026 эти механизмы реализованы в исходниках. Все исполняемые
проверки отложены владельцем до общего финала; примеры не являются runtime PASS.

`ui.navigation.define<State>` создаёт чистую декларацию. Её регистрируют один раз
в `FrontendConfig.navigation`; вход для config без React/CSS —
`@delba/frontend/navigation`. Enum alternatives задают через `field.enum`.
Существующий `ui.navigation.use` продолжает обслуживать keyboard traversal.

Host создаёт `ui.navigation.Scope` без дополнительного DOM. Его `scope` —
стабильное окно, `session` — полная effective-session generation. `policy`
разрешает предметный target, `guard` возвращает boolean/Promise<boolean>, `route`
связывает принятые переходы с router. `set` возвращает Promise с `status`:
`committed`, `cancelled`, `superseded` или `error`. Потомки и portals читают
ближайший экземпляр; отсутствие scope — ошибка. Для команды снаружи используется
явный `navigation.instance`, а не глобальный поиск первого окна.

```tsx
const navigation = ui.navigation('chat').use();
// В обработчике, не во время render:
await navigation.set({ chatId: room.id });
```

URL принимает только whitelist полей с runtime codec. Отмена сохраняет прежние
state и route; новые намерения отменяют старые. Фоновое обновление policy повторно
проверяет target, сохраняя уже ожидающее намерение. Данные и права продуктовых
объектов не хранятся в navigation.

`ui.layout.Scope` объявляет области у реального workspace host:

```tsx
<ui.layout.Scope
    id="chat"
    scope={windowId}
    session={sessionScope}
    config={{
        areas: {
            directory: { width: 376, minWidth: 272, overlayBelow: 800 },
            conversation: { grow: 1, minWidth: 280 },
            task: {
                width: { wide: 440, constrained: 400 },
                minWidth: 320,
                maxWidth: 760,
                active: Boolean(taskId),
                resize: 'left',
                remember: true,
                onClose: closeTask,
            },
        },
    }}
>
    {children}
</ui.layout.Scope>
```

`ui.layout('chat').use()` возвращает тот же controller: `container`, `onKeyDown`,
`narrow`, `fits` и именованные области. Реальный контейнер получает ref и Escape
handler явно. `layout.task.width` — ограниченная ширина, `layout.task.resize` —
готовые separator handlers/ARIA, которым проект добавляет label и оформление.
Отдельного width/open store у handle нет. `active` — boolean или явные
`{wide, constrained?, narrow?}`; закрытие вызывает owner command, возврат focus
происходит после принятого `active:false`. `onClose` возвращает false при отмене.

Типы именованных областей выводятся из авторской конфигурации через однократное
расширение публичного `LayoutRegistry` в `@delba/frontend/layout`.
Предпочтения хранят только разрешённые поля/ширины. Для восстановления после
reload `preferences.scope` у Navigation и `preferenceScope` у Layout принимают
стабильный effective actor/role/view-as key; полная session generation продолжает
отсекать старые команды и callbacks.

## Авторские пресеты

`ButtonPresets`, `FlexPresets`, `InputPresets`, `TextPresets` и типы других
владельцев описывают таблицы визуальных props со `states`. Примитив получает
объект через `preset`, явные props переопределяют его defaults. События, refs и
данные передаются экземпляру. Пресеты разрешает общий runtime Frontend.

```tsx
import { Button, Text, type ButtonPresets } from '@delba/frontend';

const presets = {
  secondary: {
    h: [32, 32, 32],
    p: [[4, 12], [4, 12], [4, 12]],
    r: [4, 4, 4],
    font: 'body',
    bg: ['var(--surface)', 'var(--surface)', 'var(--surface)'],
    states: { disabled: { opacity: 0.4 } },
  },
} satisfies ButtonPresets;

export function SaveButton() {
  return (
    <Button preset={presets.secondary} type="submit">
      <Text as="span" variant={['body', 'body', 'body']}>Сохранить</Text>
    </Button>
  );
}
```

Для простой D-роли основной состав — TSX/module.scss/index.ts. Небольшие типы
и до шести локальных пресетов находятся в TSX; поля записываются прямо, без
common/sizes/AXES/SCALES/skin boilerplate. Составные роли используют смысловые
слоты `button`/`icon`/`text` с именованными пресетами частей, затем явные overrides.
Проект OS выводит авторский текст через DText со скалярным `variant` из шести
ролей h1/h2/h3/p1/p2/p3, без публичного `preset`. Для native Button/Input/Textarea
используется именованный `font`, без дублирования raw typography. Внутри самого
Frontend подписи выводит Text; библиотека не импортирует D-роли приложения.

Семейство кнопок OS: DButton принимает `text`, DButton.Icon — только `icon` и
обязательный `aria-label`, DButton.IconText — `text` и объект `icon` с
`position: 'left' | 'right'`. DButton.Download — самостоятельная файловая
композиция со слотами button/icon и Body для имени/размера. Глиф IconText
выводится один раз, сторону меняет нативный `dir` Button row/row-reverse.

## Отображение async-состояния

`ui.async.use({resource})` принимает канонический Resource, а
`ui.async.use({resources:{project,messages}})` — именованный набор обязательных
чтений с точным data object. Формы взаимоисключающие; optional данные читаются
отдельно. Пустая дочерняя коллекция не делает весь workspace пустым. UI не
переопределяет authority и допустимое удержание данных владельца Resource.
`ui.surface.Scope active={visible}` приостанавливает действия, Form и Feed,
сохраняя их owners и черновики; `.use().props` применяется к реальному host.
React-адаптеры читают ту же область через `@delba/frontend/surface` без импорта CSS.
Modal/Backdrop продолжают использовать существующий modal owner и guard policy.

`ui.scroll.feed.use` принимает структурные `edges`, viewport-local `target` и
`scope`; автоматически загружает обе границы, сохраняет видимый anchor и
не повторяет упавший край до явного retry. Типы — `FeedScrollOptions`, `FeedEdges`,
`FeedTarget`. Scroll/DOM остаются Frontend, курсоры/retention — у SDK.
`ui.layout.define(id,config)` объявляет геометрию для одного `.Scope`, а `.use()`
читает этот же controller; новый layout store не создаётся у каждого consumer.

`renderAsyncContent(snapshot, options, children)` — чистый renderer поверх снимка
`ui.async.use`, общий для native Async и проектных адаптеров. Публичные типы —
`AsyncSnapshot<T>` и `AsyncContentOptions<T>`. Ошибка без `keepCurrent` имеет
приоритет над loading; затем выбираются фаза, пустое состояние или данные.
Явные `denied`, `missing`, `expired`, `error` завершают и одиночный источник,
и required set даже без payload ошибки. Исходный `error` сохраняется без
синтетического значения; `hasError` отражает также терминальный статус.
Native `AsyncOptions.error` получает status третьим необязательным аргументом;
по умолчанию терминальные статусы имеют разные сообщения.
`reserveLoadingSpace` по умолчанию `false`; адаптер может включить сохранение
геометрии скрытого skeleton во время ожидания. Renderer не создаёт подписки
и таймеры: lifecycle принадлежит одному `ui.async.use`.

## Раскладка

| Компонент | Применение и основной API |
| --- | --- |
| Flex | Flex-раскладка с направлением через `dir`, нейтральный поток через `display`. Layout, DOM ref, семантический тег, popup, collapse, scroll и области UI. Для `as="form"` поддерживает native `method`; POST до hydration задаётся явно через `method="post"`. |
| Grid | Двумерная сетка с адаптивной раскладкой, layout animation и keyed детьми. |
| GridItem | Размещает ячейку Grid, задаёт её область и span. |
| Section | Композиция `Flex as="section"`; по умолчанию block flow, общие layout и UI props. |
| ScrollArea | Ограниченный по размеру viewport с `axis`, `fade` и `scrollbar`. Ref указывает на сам viewport. Неподвижные части располагаются снаружи. |
| ScrollbarActivity | Добавляет наблюдение активности на имеющейся scroll-поверхности без DOM-обёртки. |
| LayoutScope | Владеет адаптивными областями одного workspace. Доступен через `@delba/frontend/layout`. |
| SurfaceScope | Передаёт вложенным компонентам и порталам состояние активности и видимости. `ui.surface.use()` возвращает обе величины и host props: hidden следует visibility, inert/aria-hidden — activity. При inactive, visible=true фон остаётся видимым без взаимодействия. |
| PresetStyles | Подключает request-scoped SSR и время жизни CSS ресурсов компонентов при `presetDelivery: 'surface'`. Вход `@delba/frontend/next-styles`; один раз в корневом Next layout, без DOM-обёртки, необязательный `nonce`. |

`alignSelf={['start', 'center', null]}` задаёт положение самой коробки в flex/grid
родителе. Поддержаны `auto`, `stretch`, `center`, `start`, `end`, `baseline`,
`flex_start`, `flex_end`; последние проецируются в `flex-start`/`flex-end`.
Это общий root prop, включая Checkbox и поле вместе с подписью/подсказкой,
а не выравнивание его control surface. Доступен в presets/states и Grid `items`.

Нейтральный контейнер после удаления Box — `Flex` с
`display={['block', 'block', 'block']}`. Прокрутка по оси `x` или `y`
задаётся через `ui.scroll` на том же DOM-узле. Ограничь viewport через layout props или размеры
`ui.scroll`. Явные layout props имеют приоритет. `shrink` задаёт flex-shrink
по полосам для элемента внутри flex-раскладки.

У layout-корней `grow` и `shrink` — адаптивные коэффициенты flex-элемента,
например `shrink={[0, 0, 0]}` для индикатора. Button также принимает адаптивный
`textAlign`; текст и размещение кнопки настраиваются props.

```tsx
import type { ReactNode } from 'react';
import { Flex } from '@delba/frontend';

export function MessageHistory({ children }: { children: ReactNode }) {
  return (
    <Flex
      display={['block', 'block', 'block']}
      h={[320, 240, 280]}
      ui={{ scroll: { preset: 'default', axis: 'y' } }}
      aria-label="История сообщений"
    >
      {children}
    </Flex>
  );
}
```

### Плавная прокрутка

Для вертикального контейнера подключи `target: 'self'` и ограничь его высоту.
Поддерево Flex получает команды через `ui.scroll.smooth.use()`.

```tsx
'use client';

import type { ReactNode } from 'react';
import { Button, Flex, ui } from '@delba/frontend';

function ScrollToStart() {
  const scroll = ui.scroll.smooth.use();
  return <Button onClick={() => scroll.scrollTo(0)}>В начало</Button>;
}

export function ScrollPanel({ children }: { children: ReactNode }) {
  return (
    <Flex h={[320, 240, 280]} ui={{ scroll: { preset: 'smooth', target: 'self' } }}>
      <ScrollToStart />
      {children}
    </Flex>
  );
}
```

`target: 'window'` подключает прокрутку документа. Опциональный `pathname`
связывает её с маршрутом. Изменение query при том же pathname сохраняет
позицию, а Back/Forward сохраняет восстановление браузера. Контроллер
предоставляет `scrollTo`, `stop`, текущий `scrollY` и `subscribe`.

## Текст и графика

| Компонент | Применение и основной API |
| --- | --- |
| Text | Семантика через `as`, именованная типографика через адаптивный `variant` и текстовые эффекты, включая timeline. |
| LexicalText | Вывод HTML или Lexical document. Общие стили форматированного текста доступны через `richTextClasses`. |
| RichEditor | Общее ядро Lexical с подключаемыми узлами, историей и плагинами редактора. `afterPlugins` позволяет consumer-плагину синхронизации монтироваться после общей истории/списков/ссылок. |
| RichEditorContent | Редактируемая поверхность Lexical внутри RichEditor. `editable['data-ui-form-field']` связывает документ с именованным Form field и focus ошибки. `placeholder` передаётся RichTextPlugin; `document={false}` использует существующего владельца block parent; `unstyled` оставляет document typography потребителю. По умолчанию сохраняется прежняя обёртка и оформление. |
| Icon | Inline SVG из `src`, `component` или проектного `name`. Размеры SVG и корня задаются отдельно, paint управляется props SVG. |
| Img | Next Image с адаптивным `src`, сменой изображения, loading и доступным `alt`. |
| Skeleton | Сохраняет геометрию ожидаемого контента. |
| GradientBorder | Декоративная рамка сохраняет клики и overflow содержимого. |

Общие глифы контролов находятся в `assets/icons/controls/<semantic>.svg` и
доступны как `@delba/frontend/icons/controls/<semantic>.svg`. Отдельные формы
сохраняют отдельные SVG. Цветовые варианты используют props `color`, `fill`
или `stroke`. `currentColor` наследует цвет, а исходный fill/stroke SVG
служит запасным значением. Проектные design assets и словарь `name` остаются
у приложения, поиск по `name` использует его `public/icons`.

## Поля и действия

| Компонент | Применение и основной API |
| --- | --- |
| Button | Действие или переход. Сохраняет нативный тип кнопки/ссылки, ref, disabled/pending, подсказку и popup. `font` выбирает именованную типографику, `textAlign` — выравнивание текста по полосам, `dir` — направление и порядок частей. |
| Calendar | Оформленный выбор локальной даты `YYYY-MM-DD`. `minValue` и `maxValue` включены в диапазон. Calendar и поле даты Input используют общее ядро. |
| Input | Нативное однострочное поле, date и маски, validation, error/feedback и действия. Обновление значения и встроенные действия используют его полевой controller. |
| DurationPicker | Выбор длительности в часах и минутах. |
| ColorPicker | Компактный swatch opener и dialog-popover на existing Dropdown. Controlled `value: string \| null` — `#RRGGBB` или default; `onChange` вызывается только после выбора палитры, Apply валидного HEX или сброса. `allowClear={false}` убирает reset/default action и не допускает nullable commit; по умолчанию true. `ariaLabel`, `disabled`, optional `palette`, localized `labels` (включая `empty` для незаданного цвета), visual `button`/`swatch`/`input`/`action` и `panel`. Escape/Cancel/outside dismiss отменяют черновик; невалидный HEX не изменяет value. |
| Textarea | Нативное многострочное поле с layout и состояниями ввода. |
| LexicalTextarea | Редактор документа со списками, ссылками и переменными. `onChange` получает snapshot документа, а ref — документный handle. |
| Select | `options` и группы, одиночное `value` или массив при `multiple`. `search` передаёт запрос потребителю, выбранная подпись сохраняется при временном отсутствии options. |
| Checkbox | Нативный boolean или независимый выбор варианта. |
| Radio | Один вариант в нативной радиогруппе. |
| ChoiceButtons | Короткий видимый набор вариантов. |
| SwitchButton | Переключатель boolean с нативным состоянием поля. |
| PhoneField | Номер и страна. Callback получает структурированные сведения о номере. Также из `@delba/frontend/phone-field`. |

Checkbox сохраняет native input/ref/name/form, checked/defaultChecked и Form binding.
`indicator={false}` скрывает только декоративную коробку. `indicator={{ box, icon }}`
принимает visual `Preset<FlexProps>`/`Preset<IconProps>`; тот же объект можно задать
в `CheckboxPresets`. События, source глифа и ref в visual slots не входят.
Native Checkbox рисует check либо mixed mark, обслуживает focus ring и передаёт
box состояния `hover`, `focus`, `active`, `checked`, `mixed`, `error`, `disabled`.
`checked` передаётся также для mixed и сохраняет оформление при disabled;
обычный `active` в общем Preset подавляется при disabled. `indeterminate` задаёт
native property и `aria-checked="mixed"`, не изменяя native submitted checked value.

Select `onChange` получает `T | null` или `T[]` по ветке `multiple`, не ChangeEvent.
Публичный `SelectRenderValuePayload<T>` для `renderValue` содержит `selectedOption`,
`selectedOptions`, `multiple`, `placeholder`, `hasSelectedValue`. `name` связывается
с Form и hidden entries владельцем Select; повторять Form binding в адаптере не нужно.
Ref остаётся ref корня Select, не HTMLSelectElement.
`scrollbar` оформляет нативную прокрутку списка через общую политику ScrollArea.
`panel.matchTriggerWidth` по умолчанию true; false разрешает панели расширяться
под содержимое. Минимальную ширину поля можно сохранить через
`panel.minW: 'var(--dropdown-anchor-width)'`, ограничив её шириной viewport.

### Длительность с собственной разметкой

`ui.duration.use({ value, onChange, maxMinutes?, disabled?, scope? })` принимает
управляемое число минут. Передай `hoursProps`/`minutesProps` двум Input, а
`rootRef` — общему контейнеру. `commit`, `cancel` и `clamp` доступны отдельно.
Механизм допускает временно пустой числовой черновик, нормализует перенос минут
на blur/Enter и ограничивает итог целыми неотрицательными минутами до maxMinutes
(по умолчанию 1440). Enter и последующий blur не дублируют изменение.
Escape отменяет черновик, смена scope сбрасывает ввод предыдущего объекта.
Стрелки и колесо используют шаг 60 для часов и 1 для минут; Ctrl/Meta выбирает
10, Shift — 30. Nonpassive wheel listener и его cleanup принадлежат Frontend.
Disabled блокирует изменение; подписи и расположение полей задаёт потребитель.
DurationPicker сохраняет отдельное представление колёс и общую арифметику границ.

`onChange.preventDefault()` отменяет дальнейшее изменение модели Input/Textarea,
включая привязку Form. У неконтролируемого текстового поля восстанавливается прежний текст. Выбранный
браузером FileList программно не восстанавливается.

Поля с `name` участвуют в нативном FormData, сохраняют reset и события.
Controlled режим получает значение от владельца, default prop задаёт начальное
значение uncontrolled режима. LexicalTextarea синхронизирует внешний `content`
без пользовательского `onChange`. Его handle поддерживает focus/reset/setContent/
insertVariable/getValue; пользовательский callback получает `json`, `plainText`,
`characters`, `isEmpty`.

### Календарь с собственной разметкой

```tsx
'use client';

import { Button, Flex, ui } from '@delba/frontend';

export function DateChoices() {
  const { days, month, selection } = ui.calendar.use({ defaultMonth: '2026-11' });
  return (
    <Flex as="section" aria-label="Выбор даты">
      <Button onClick={month.previous}>Предыдущий месяц</Button>
      <Button onClick={month.next}>Следующий месяц</Button>
      {days.map(day => (
        <Button
          key={day.date}
          disabled={day.disabled}
          aria-pressed={day.selected}
          onClick={() => { selection.pick(day.date); }}
        >
          {day.date}
        </Button>
      ))}
    </Flex>
  );
}
```

Месяц задаётся `month` / `defaultMonth` в формате `YYYY-MM`, выбранная дата —
`value` / `defaultValue` в формате `YYYY-MM-DD`. `value: null` означает
управляемый пустой выбор. `onPick` вызывается при каждом разрешённом выборе,
включая повторное нажатие. Передай `items` и `getDate` для группировки данных.
Для расчётов отдельно от UI импортируй `calendar` из
`@delba/frontend/calendar`, например `calendar.monthGrid('2026-11')`.

### Выбор элементов и диапазон checkbox

`ui.collection.use(definition, items, { value, onValueChange })` принимает
список ID от владельца. Для локального выбора используй `defaultValue`.
`mode: 'single'` ограничивает выбор одним ID, `retainMissing` сохраняет
выбранные ID при временном отсутствии строк, а новый `scope` сбрасывает
локальный выбор и якорь.

Для диапазона отметок `ui.collection.check.use({ scope, items, canChange,
isChecked, onChange })` возвращает `captureProps` для контейнера,
`change(row, event)` для нативного checkbox и `checkAll()` для отметки
доступных строк. `onChange(rows, checked)` получает только изменяемые строки
с новым состоянием. Для последовательной записи используй
`applyCheckRange(rows, row => save(row, checked))` из `@delba/frontend`. Первый отказ
останавливает диапазон, подтверждённые записи сохраняются.

## Анимация компонентов

Каналы `animate` описаны в [архитектуре](architecture.md#движение-и-первый-показ).
Доступные эффекты задаёт тип компонента.

| Компонент | Особенности каналов |
| --- | --- |
| Text | Timeline и counter используют `appearance`. Изменение текста и счётчика использует `change`, а текстовый slide может реагировать на `hover`. Тип выбирает один эффект, управляющий содержимым. |
| Flex | `change` использует ключ содержимого. На одном корневом узле применяй `appearance` или `change`. К каждому можно добавить hover и idle. |
| Grid | `change.effect: 'layout'` перестраивает элементы по стабильным ключам. |
| Icon и Img | `change` задаёт смену значка или изображения. Например, `swap` у Icon и `fade` у Img. |
| Img и Video | Поддержанный hover на рамке медиа — `transform`. |
| GradientBorder | `idle: { effect: 'trace', duration }` управляет бликом контура. |
| Modal и Dropdown | `appearance: { when: 'open', effect: 'fade' }` привязывает эффект к открытию. Modal принимает его в `animate`, Dropdown — в `panel.animate`. |
| PageTransition | `change` применяется при изменении `location`. Например, `{ change: { effect: 'up', duration: 'fast' } }`. |

Button принимает `appearance`, `hover` и `idle`. Подсказка задаётся объектом
`ui.popup` с `preset: 'tooltip'`, `text` и необязательными
`position`, `gap`, `surface`. При миграции Button перенеси `tooltip`,
`tooltipDirection` и `tooltipGap` в `text`, `position` и `gap` этого объекта.
Проектные D-роли передают настройки подсказки тем же объектом `ui.popup`.

```tsx
import { Button } from '@delba/frontend';

export function OrdersLink() {
  return (
    <Button
      href="/orders"
      animate={{
        appearance: { when: 'load', effect: 'fade', duration: 'fast' },
        hover: { effect: 'rise', fill: 'var(--primary-hover)' },
        idle: { effect: 'glow' },
      }}
      ui={{
        popup: {
          preset: 'tooltip',
          text: 'История и статусы заказов',
          position: 'bottom',
          gap: 8,
          surface: true,
        },
      }}
    >
      Заказы
    </Button>
  );
}
```

Flex может выбрать `change` вместо `appearance`. Публичный
`FlexContentAnimate` включает поля `effect`, `key` и необязательную `duration`.
Ключ меняется вместе с содержимым, внешний React key
остаётся стабильным.

```tsx
import { Flex } from '@delba/frontend';

export function OrderStatus({ status }: { status: string }) {
  return (
    <Flex
      animate={{
        change: { effect: 'fade', key: status, duration: 'fast' },
        hover: { effect: 'transform', y: -4 },
      }}
    >
      {status}
    </Flex>
  );
}
```

## Раскрытие, слои и обратная связь

| Компонент | Применение и основной API |
| --- | --- |
| Accordion | Группа разделов `Accordion.Item` с `value` либо `defaultValue`, `onValueChange`, `multiple`, `collapsible`, общими `headingAs` и `indicator`. |
| Dropdown | Панель возле триггера. Позиционирование, dismiss, overlay и nested portal принадлежат поверхности. По умолчанию быстрый `panel.animate.appearance` при open/close; явный `panel.animate` заменяет эффект. |
| ContextPopup | Контекстная панель в переданной `point` с opener и возвратом фокуса. `point: null` закрывает панель с сохранением DOM до завершения исчезновения. `ui.popup` context поддерживает `includeControls: true` для вложенных ссылок/кнопок; текстовые поля сохраняют native menu. |
| MediaDropDown | Выбор медиа через URL или загрузку файла. |
| Modal | Диалог с `trigger` или `open` и `onOpenChange`, overlay, focus boundary и доступным именем. `suspended` временно скрывает уже открытый диалог, сохраняя portal и state детей; активные focus/Escape/scroll lock отключаются. Вложенные диалоги наследуют suspension, настоящее закрытие уничтожает скрытое содержимое. `inheritSuspension` по умолчанию `true`; независимое решение может отключить наследование, но собственный `suspended` всегда имеет приоритет. `drag: { handle, margin }` задаёт селектор ручки и отступ от viewport в CSS px. `closeOn.ignoreWithin` оставляет клавиатурные события области, выбранной селектором. `scroll.overflow` выбирает `auto` или `hidden`. `scroll.layout: 'column'` переключает существующий content viewport на Flex column; default `'block'` сохраняет прежний flow. Для собственного вложенного scroll owner сочетать `layout: 'column'`, `overflow: 'hidden'`, `gutter: false`, без private DOM selectors. |
| ModalProvider | Стек модальных окон и программное открытие через `useModal`. |
| Tooltip | Краткое пояснение. Действие сохраняет собственное доступное имя. Активация триггера убирает подсказку до нового hover/focus; смена подписи не возвращает уже закрытую focus-подсказку. |
| TooltipScope | Подключает подсказки со scoped-настройкой к области интерфейса. |
| ActionInvocationProvider | Область обработки pending, ошибок и отмены прикладного действия. |
| NavigationGuardScope | Область dirty-editor guards; последовательно подтверждает переход через смонтированные редакторы. |
| ToastProvider | Очередь уведомлений через `useToast` или `toast`. `viewport` задаёт положение, align, zIndex, gap, p и maxW существующего portal viewport через публичные Flex props. `ToastOptions.content?: ReactNode` передаёт прикладное содержимое в `renderToast`; обязательный `title` остаётся читаемым fallback стандартной карточки. Очередь, dismiss и таймеры остаются у Provider. |
| TabTrack | `value` и `thumb` для индикатора у активного дочернего элемента. |
| InteractionScope | Контекст активности без дополнительной DOM-обёртки. |

В Accordion single использует ключ или `null`, multiple — список ключей.
По умолчанию все разделы закрыты, один открытый раздел можно закрыть повторно.
Заголовок группы по умолчанию `h3`, элемент может его переопределить.
`Accordion.Item` принимает уникальный `value` и обязательный объект
`trigger={{ content, ...settings }}` с настройками Button. `panelProps` задаёт
раскладку, атрибуты и ref панели. Disclosure связывает триггер и панель через
ARIA, управляет клавиатурой и пропускает disabled пункты. `indicator={null}`
скрывает общий индикатор.

Группа и отдельный пункт принимают `collapse?: DisclosureCollapseOptions`.
Настройки группы наследуются пунктами, пункт переопределяет отдельные поля.
`collapse={{ animated: false, fade: false }}` раскрывает сразу, сохраняя общий
collapse lifecycle, hidden/inert и связь ARIA. `animated` также доступен обычным
`collapse` props и `ui.collapse.use`; `false` отменяет только предыдущий ход
этого collapse. `open`, control ref и browser-find принадлежат Disclosure;
прикладной код не дублирует expanded/id/ARIA панели. По умолчанию анимация сохранена.

ActionInvocationProvider владеет собственным admission pool. Одинаковые
`admissionKey` внутри одной provider scope/identity разделяют pending до settlement,
включая unmount вызывающего контрола. Разные provider instances изолированы даже
при одинаковом `scopeKey`; standalone hooks имеют собственные pools. Session epoch,
identity и mounted guards по-прежнему подавляют устаревшую доставку callbacks/errors.

```tsx
import { Accordion } from '@delba/frontend';

export function Help() {
  return (
    <Accordion defaultValue="delivery">
      <Accordion.Item value="delivery" trigger={{ content: 'Доставка' }}>
        Заказ можно получить в студии.
      </Accordion.Item>
      <Accordion.Item value="payment" trigger={{ content: 'Оплата' }}>
        Способ оплаты указывается в заказе.
      </Accordion.Item>
    </Accordion>
  );
}
```

В Next интерактивное состояние примеров размещается под client boundary.

## Медиа и движение

| Компонент | Применение и основной API |
| --- | --- |
| Carousel | Swiper-карусель. `children`, `slidesPerView`, `gap`, `orientation`, `effect`, `drag`, `autoplay` и внешние контролы. |
| CarouselDots | Индикаторы выбранного слайда. Также из `@delba/frontend/carousel`. |
| CarouselNav | Навигация карусели. Также из `@delba/frontend/carousel`. |
| Marquee | Непрерывная декоративная лента. |
| Video | HTML-видео, адаптивные источники и native controls. |
| VideoPlayer | Плеер с собственными контролами и внешним контроллером `useVideoPlayer`. |
| NativeCarousel | Scroll-snap карусель с `useCarouselController`, keyboard/drag и autoplay из `@delba/frontend/carousel`. |
| CarouselProgress | Прогресс воспроизведения из `@delba/frontend/carousel`. |
| CarouselTimer | Таймер воспроизведения из `@delba/frontend/carousel`. |
| PageTransition | React ViewTransition с `location` по pathname и `animate.change`. Сохраняет дерево роутера. |

NativeCarousel использует один controller для навигации, drag, autoplay и
синхронизации и сохраняет один экземпляр интерактивных детей. Время, pause
reasons и прогресс относятся к одному воспроизведению. Swiper остаётся основой
публичного Carousel.

В каталоге перечисляются экспортируемые React-компоненты, включая providers и
публичные составные части. Добавляй публичный компонент и его строку вместе.
Внутренние FieldFrame и CollapseWrap принадлежат своим механизмам.


### Explicit collection activation and Select focus

`ui.collection.use(definition, items, { activation: 'explicit' })` opts a multiple collection into deliberate selection: plain row clicks do not start a selection, while Ctrl/Meta, Shift, explicit menu commands and Ctrl/Meta+Space can. Existing collections default to `plain`. Once active, plain row clicks toggle; Ctrl/Meta+A operates only on the loaded items in active explicit selection. Nested controls and selected text remain independent.

Select pointer hover updates the active option without scrolling; keyboard navigation and opening may reveal the focused option within the existing viewport. The popup height accounts for panel borders. The caller retains its scrollbar/width options. Async completed data and errors are rendered independently of a skeleton exit timer.

Short Select lists use intrinsic option height within available viewport space. Only lists exceeding visibleOptions use the preferred row-count height budget. Rows may exceed trigger height.


## Draft values and navigation guards

`ui.form.draft.use(initial, { baseline, normalize })` owns a working value and its
confirmed baseline when a product command owns the transaction. `snapshot()` keeps
File identity while copying plain containers. `receive()` refreshes untouched
paths, `commit(submitted, saved)` acknowledges the submitted snapshot without
erasing later edits, and `reset(value)` changes the owner identity's baseline.
`sameDraftValue`, `snapshotDraftValue` and `reconcileDraftValue` expose the same
value semantics. The full `ui.form.use` retains its existing field and submit API.

`ui.navigation.guard.Scope` groups mounted editors without adding DOM.
`ui.navigation.guard.use(dirty)` returns `attempt`, `asking`, `confirm` and `cancel`;
the consumer renders the confirmation. `ui.navigation.guard.attempt.use()` lets
the host request departure through those same guards. The hook installs
`beforeunload` only while dirty. Product refresh and permission policies stay in
the consumer.

`ui.action.use({ action, concurrency: 'parallel' })` admits independent commands
while keeping pending until all active commands settle. Default concurrency is
`single`; an explicit `admissionKey` remains exclusive in either mode.


`ui.form.use` exposes `clearErrors()` to hide revealed validation and clear a rejected
command while preserving every current draft value, revision and File identity.
Client validation remains available in `errors`/`valid`; `fieldError` follows the
normal edited/revealed presentation after the next edit or submission.
