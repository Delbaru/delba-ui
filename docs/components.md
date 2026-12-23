# Публичные компоненты

Актуальный breaking-контракт и границы текущей поставки — [DX v2.1](migration-dx-2.1.md).

Импортируй из `@delba/frontend`, если в строке не указан выделенный вход. Полные
типы и JSDoc принадлежат публичным экспортам [src/index.ts](../src/index.ts) и
[выделенным entrypoints](architecture.md#границы-импорта). Проектные экраны
сначала используют свои D-роли и пресеты. Указанные примеры описывают публичный API.

## ClipShape

`ClipShape` рисует фигурный фон под контентом. Импортируйте компонент, `clipArc`
и тип `ClipShapeMove` из `@delba/frontend`. Фигура задаётся стартом `start` и
массивом ходов `moves`. Ортогональные ходы `h` и `v` принимают длину и радиус
угла, диагональный ход `d` принимает пару смещений и необязательный радиус.
`clipArc` возвращает последовательность фиксированных диагональных ходов.

Помечайте `flex: true` парные рёбра в противоположных направлениях, чтобы они
подстраивались под ширину и высоту блока, а вырезы сохраняли размеры. Для
геометрии ниже desktop-брейкпоинта темы задайте `movesBelow` и при необходимости
`startBelow`. `scaleWithRpx` масштабирует координаты и радиусы в единицах темы.

`background` принимает SVG-заливку, в том числе цвет темы, а
`backgroundSlot` принимает декоративное медиа или градиент. `stroke` и
`strokeWidth` задают внутреннюю обводку. Контур применяется только к декоративному
слою и не ограничивает раскладку, взаимодействие и фокус потомков.
Содержимое присутствует при SSR, фон рассчитывается при первом замере в браузере.

## Workspace Navigation и Layout

`frontend.layout.windows` (включая вход `@delba/frontend/layout`) — чистые операции
для групп вкладок и плавающих окон. Host передаёт `WindowLayout` с собственными
полями и `WindowMetrics` для предметных размеров. `layoutRects`, `clampWindow`,
`dropTarget`, `dockEntry`, `floatEntry`, `resizeColumns`, `resizeGroups` и `nextTab`
не создают store, не читают DOM и не выполняют navigation. Host принимает переход,
проверяет dirty/ACL policy, хранит scope и отображает подписи. Операции копируют
геометрию, группы и entries, сохраняя дополнительные поля host.

В E1 от 29.11.2026 эти механизмы реализованы в исходниках. Все исполняемые
проверки отложены владельцем до общего финала; примеры не являются runtime PASS.

`frontend.navigation.define<State>` создаёт чистую декларацию. Её регистрируют один раз
в `FrontendSettings.navigation`; вход для config без React/CSS —
`@delba/frontend/navigation`. Enum alternatives задают через `field.enum`.
Существующий `frontend.navigation.use` продолжает обслуживать keyboard traversal.

Host создаёт `frontend.navigation.Scope` без дополнительного DOM. Его `scope` —
стабильное окно, `session` — полная effective-session generation. `policy`
разрешает предметный target, `guard` возвращает boolean/Promise<boolean>, `route`
связывает принятые переходы с router. `set` возвращает Promise с `status`:
`committed`, `cancelled`, `superseded` или `error`. Потомки и portals читают
ближайший экземпляр; отсутствие scope — ошибка. Для команды снаружи используется
явный `navigation.instance`, а не глобальный поиск первого окна.

```tsx
const navigation = frontend.navigation('chat').use();
// В обработчике, не во время render:
await navigation.set({ chatId: room.id });
```

URL принимает только whitelist полей с runtime codec. Отмена сохраняет прежние
state и route; новые намерения отменяют старые. Фоновое обновление policy повторно
проверяет target, сохраняя уже ожидающее намерение. Данные и права продуктовых
объектов не хранятся в navigation.

`frontend.layout.Scope` объявляет области у реального workspace host:

```tsx
<frontend.layout.Scope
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
</frontend.layout.Scope>
```

`frontend.layout('chat').use()` возвращает тот же controller: `container`, `onKeyDown`,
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

`frontend.preset.Map<frontend.button.Props>`, `frontend.preset.Map<frontend.flex.Props>`, `frontend.preset.Map<frontend.input.Props>`, `frontend.preset.Map<frontend.text.Props>` и типы других
владельцев описывают таблицы визуальных props со `states`. Примитив получает
объект через `preset`, явные props переопределяют его defaults. События, refs и
данные передаются экземпляру. Пресеты разрешает общий runtime Frontend.

```tsx
import { frontend, Button, Text } from '@delba/frontend';

const presets = {
  secondary: {
    h: [32, 32, 32],
    p: [[4, 12], [4, 12], [4, 12]],
    r: [4, 4, 4],
    font: 'body',
    bg: ['var(--surface)', 'var(--surface)', 'var(--surface)'],
    states: { disabled: { opacity: 0.4 } },
  },
} satisfies frontend.preset.Map<frontend.button.Props>;

export function SaveButton() {
  return (
    <Button preset={presets.secondary} type="submit">
      <Text
          as="span"
          font="body"
      >
          Сохранить
      </Text>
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
выводится один раз, сторону меняет нативный `dir` Button row/row_reverse.

## Отображение async-состояния

`frontend.async.use({resource})` принимает канонический Resource, а
`frontend.async.use({resources:{project,messages}})` — именованный набор обязательных
чтений с точным data object. Формы взаимоисключающие; optional данные читаются
отдельно. Пустая дочерняя коллекция не делает весь workspace пустым. UI не
переопределяет authority и допустимое удержание данных владельца Resource.
`frontend.surface.Scope active={visible}` приостанавливает действия, Form и Feed,
сохраняя их owners и черновики; `.use().props` применяется к реальному host.
React-адаптеры читают ту же область через `@delba/frontend/surface` без импорта CSS.
Modal/Backdrop продолжают использовать существующий modal owner и guard policy.

`frontend.scroll.feed.use` принимает структурные `edges`, viewport-local `target` и
`scope`; автоматически загружает обе границы, сохраняет видимый anchor и
не повторяет упавший край до явного retry. Типы — `FeedScrollOptions`, `FeedEdges`,
`FeedTarget`. Scroll/DOM остаются Frontend, курсоры/retention — у SDK.
`frontend.layout.define(id,config)` объявляет геометрию для одного `.Scope`, а `.use()`
читает этот же controller; новый layout store не создаётся у каждого consumer.

`renderAsyncContent(snapshot, options, children)` — чистый renderer поверх снимка
`frontend.async.use`, общий для native Async и проектных адаптеров. Публичные типы —
`AsyncSnapshot<T>` и `AsyncContentOptions<T>`. Ошибка без `keepCurrent` имеет
приоритет над loading; затем выбираются фаза, пустое состояние или данные.
`reserveLoadingSpace` по умолчанию `false`; адаптер может включить сохранение
геометрии скрытого skeleton во время ожидания. Renderer не создаёт подписки
и таймеры: lifecycle принадлежит одному `frontend.async.use`.

## Раскладка

| Компонент | Применение и основной API |
| --- | --- |
| Flex | Flex-раскладка с направлением через `dir`, нейтральный поток через `display`. Layout, DOM ref, семантический тег, popup, collapse, scroll и области UI. Для `as="form"` поддерживает native `method`; POST до hydration задаётся явно через `method="post"`. |
| Grid | Двумерная сетка с адаптивной раскладкой, layout animation и keyed детьми. |
| GridItem | Размещает ячейку Grid, задаёт её область и span. |
| Section | Композиция `Flex as="section"`; по умолчанию block flow, общие layout и UI props. |
| ClipShape | Фигурный фон по контуру `moves`, масштабирование RPX и отдельный контур ниже desktop. [API](#clipshape) |
| ScrollArea | Ограниченный по размеру viewport с `axis`, `fade` и `scrollbar`. Ref указывает на сам viewport. Неподвижные части располагаются снаружи. |
| ScrollbarActivity | Добавляет наблюдение активности на имеющейся scroll-поверхности без DOM-обёртки. |
| LayoutScope | Владеет адаптивными областями одного workspace. Доступен через `@delba/frontend/layout`. |
| SurfaceScope | Передаёт вложенным компонентам и порталам состояние активности поверхности. |
| PresetStyles | Подключает request-scoped SSR и время жизни CSS ресурсов компонентов при `presetDelivery: 'surface'`. Вход `@delba/frontend/next-styles`; один раз в корневом Next layout, без DOM-обёртки, необязательный `nonce`. |

`align_self={['start', 'center', null]}` задаёт положение самой коробки в flex/grid
родителе. Поддержаны `auto`, `stretch`, `center`, `start`, `end`, `baseline`,
`flex_start`, `flex_end`; последние проецируются в `flex-start`/`flex-end`.
Это общий root prop, включая Checkbox и поле вместе с подписью/подсказкой,
а не выравнивание его control surface. Доступен в presets/states и Grid `items`.

Общие визуальные props поддерживают `outline` (строка нативного CSS),
`outline_offset` (число RPX, в том числе отрицательное, либо CSS-длина),
`text_decoration` (строка нативного CSS), `overflow_wrap`
(`normal | break_word | anywhere`) и `text_wrap`
(`wrap | nowrap | balance | pretty | stable | auto`). Каждый принимает scalar
или `[desktop, mobile, tablet]` с `null` для пропущенной полосы, доступен в
`preset` и `states`, например `focus_visible: { outline: 'var(--border-focus) solid var(--primary)', outline_offset: -2 }`.
Outline не навязывает проектный focus skin. При его отключении проект сохраняет
различимый клавиатурный фокус другим оформлением. У полей с отдельным
`data-ui-preset-field` эти свойства оформляют control surface; у остальных
примитивов — root. `white_space` применяется раньше `text_wrap`, чтобы его
шорткат не сбрасывал явное управление переносом.

Нейтральный контейнер после удаления Box — `Flex` с
`display={['block', 'block', 'block']}`. Прокрутка по оси `x` или `y`
задаётся через `frontend.scroll` на том же DOM-узле. Ограничь viewport через layout props или размеры
`frontend.scroll`. Явные layout props имеют приоритет. `shrink` задаёт flex-shrink
по полосам для элемента внутри flex-раскладки.

У layout-корней `grow` и `shrink` — адаптивные коэффициенты flex-элемента,
например `shrink={[0, 0, 0]}` для индикатора. Button также принимает адаптивный
`text_align`; текст и размещение кнопки настраиваются props.

```tsx
import type { ReactNode } from 'react';
import { frontend, Flex } from '@delba/frontend';

export function MessageHistory({ children }: { children: ReactNode }) {
  return (
    <Flex
      display={['block', 'block', 'block']}
      h={[320, 240, 280]}
      frontend={{ scroll: { preset: 'default', axis: 'y' } }}
      aria-label="История сообщений"
    >
      {children}
    </Flex>
  );
}
```

### Плавная прокрутка

Для вертикального контейнера подключи `target: 'self'` и ограничь его высоту.
Поддерево Flex получает команды через `frontend.scroll.smooth.use()`.

```tsx
'use client';

import type { ReactNode } from 'react';
import { Button, Flex, frontend } from '@delba/frontend';

function ScrollToStart() {
  const scroll = frontend.scroll.smooth.use();
  return <Button onClick={() => scroll.scrollTo(0)}>В начало</Button>;
}

export function ScrollPanel({ children }: { children: ReactNode }) {
  return (
    <Flex h={[320, 240, 280]} frontend={{ scroll: { preset: 'smooth', target: 'self' } }}>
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
| Text | Семантика через `as`, именованная типографика через адаптивный `font` и текстовые эффекты через `frontend.motion`, включая timeline. |
| LexicalText | Вывод HTML или Lexical document. Общие стили форматированного текста доступны через `richTextClasses`. |
| RichEditor | Общее ядро Lexical с подключаемыми узлами, историей и плагинами. `afterPlugins` монтирует consumer plugins после общей истории/списков/ссылок. Тип — `frontend.editor.Props`. |
| RichEditorContent | Редактируемая поверхность Lexical: `document={false}` использует существующего block parent, `unstyled` сохраняет typography потребителя, `placeholder` принадлежит RichTextPlugin. `editable['data-ui-form-field']` связывает документ с именованным Form field. Тип — `frontend.editor.ContentProps`. |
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
| Button | Действие или переход. Сохраняет нативный тип кнопки/ссылки, ref, disabled/pending, подсказку и popup. `font` выбирает именованную типографику, `text_align` — выравнивание текста по полосам, `dir` — направление и порядок частей. |
| Calendar | Оформленный выбор локальной даты `YYYY-MM-DD`. `minValue` и `maxValue` включены в диапазон. Calendar и поле даты Input используют общее ядро. |
| Input | Нативное однострочное поле, date и маски, validation, error/feedback и действия. Значение занимает доступную высоту строки, рамка и индикатор фокуса принадлежат её поверхности. Placeholder сохраняется в фокусе до ввода значения. |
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
принимает visual `Preset<frontend.flex.Props>`/`Preset<frontend.icon.Props>`; тот же объект можно задать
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
`panel.min_w: 'var(--dropdown-anchor-width)'`, ограничив её шириной viewport.

### Длительность с собственной разметкой

`frontend.duration.use({ value, onChange, maxMinutes?, disabled?, scope? })` принимает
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

import { Button, Flex, frontend } from '@delba/frontend';

export function DateChoices() {
  const { days, month, selection } = frontend.calendar.use({ defaultMonth: '2026-11' });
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

`frontend.collection.use(definition, items, { value, onValueChange })` принимает
список ID от владельца. Для локального выбора используй `defaultValue`.
`mode: 'single'` ограничивает выбор одним ID, `retainMissing` сохраняет
выбранные ID при временном отсутствии строк, а новый `scope` сбрасывает
локальный выбор и якорь.

Для диапазона отметок `frontend.collection.check.use({ scope, items, canChange,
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

Text принимает `frontend.motion.animate.hover: { effect: 'text_slide', source: 'closest', hover_color: 'currentColor', duration: 'normal' }`.
Два слоя подписи и клип принадлежат Text: исходный текст уходит вверх, копия входит снизу.
Icon принимает `frontend.motion.animate.hover: { effect: 'slide', source: 'closest', direction: 'right', duration: 'normal' }`.
Направление `up` (по умолчанию), `down`, `left`, `right`, `up_left`, `up_right`,
`down_left` или `down_right` задаёт выход исходного glyph; копия входит с противоположной
стороны. Например, `up_right` выводит исходный glyph вверх-вправо, а копия входит
снизу-слева. Перемещение по каждой выбранной оси равно размеру glyph.
`Icon.flip_y` отражает оба glyph по вертикали,
сохраняя `rotate` и slide. Проп `Icon.hover` по-прежнему задаёт второй glyph;
при его отсутствии используется копия исходного. SVG paint, включая `currentColor`, сохраняется.
Оба эффекта используют общий interaction executor: `source` — `self` по умолчанию,
`parent` или `closest` (ближайший родительский motion scope, ссылка или button).
Отсчёт начинается от публичного host Text или визуального корня Icon (для href —
от ссылки), а внутренние слои остаются только целью анимации.
Keyboard focus активирует тот же эффект; disabled, aria-disabled и inert его подавляют,
touch pointer не включает hover, отмена pointer и unmount освобождают состояние/подписки.
При reduced motion Text меняет цвет без перемещения, Icon с одним источником оставляет
видимый исходный glyph, а с `hover` переключает glyph без перехода.

У Icon `w`/`h` и их min/max задают размер glyph, `root_w`/`root_h` — окружающей
рамки, `root_bg` — её исходный фон. При наличии рамки обычные `bg`, `color`,
`border`, `states={{ hover: { bg, color }, focus: { bg, color } }}` и `className`
доставляются на рамку; glyph наследует её цвет. `link_state` применяется к тому же
корню. Программы размеров glyph и оформления корня разрешает общий Preset executor
с обычным приоритетом defaults → preset → явные props; отдельного root-states API нет.
Для `href` внешняя ссылка единолично получает margin, grow/shrink, align_self,
position, offsets и z_index; paint и native style остаются на визуальной поверхности.
| Img и Video | Поддержанный hover на рамке медиа — `transform`. |
| GradientBorder | `idle: { effect: 'trace', duration }` управляет бликом контура. |
| Modal и Dropdown | `appearance: { when: 'open', effect: 'fade' }` привязывает эффект к открытию. Modal принимает его в `frontend.motion.animate`, Dropdown — в `panel.frontend.motion.animate`. |
| PageTransition | `change` применяется при изменении `location`. Например, `{ change: { effect: 'up', duration: 'fast' } }`. |

Button принимает `appearance`, `hover` и `idle`. Подсказка задаётся объектом
`frontend.popup` с `preset: 'tooltip'`, `text` и необязательными
`position`, `gap`, `surface`. При миграции Button перенеси `tooltip`,
`tooltipDirection` и `tooltipGap` в `text`, `position` и `gap` этого объекта.
Проектные D-роли передают настройки подсказки тем же объектом `frontend.popup`.

```tsx
import { frontend, Button } from '@delba/frontend';

export function OrdersLink() {
  return (
    <Button
      href="/orders"
      frontend={{
        motion: {
          animate: {
            appearance: { when: 'load', effect: 'fade', duration: 'fast' },
            hover: { effect: 'rise', fill: 'var(--primary-hover)' },
            idle: { effect: 'glow' },
          },
        },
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
`frontend.flex.Animate['change']` включает поля `effect`, `key` и необязательную `duration`.
Ключ меняется вместе с содержимым, внешний React key
остаётся стабильным.

```tsx
import { frontend, Flex } from '@delba/frontend';

export function OrderStatus({ status }: { status: string }) {
  return (
    <Flex
      frontend={{
        motion: {
          animate: {
            change: { effect: 'fade', key: status, duration: 'fast' },
            hover: { effect: 'transform', y: -4 },
          },
        },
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
| Dropdown | Панель возле триггера. Позиционирование, dismiss, overlay и nested portal принадлежат поверхности. Быстрый open/close эффект задаётся владельцем через `panel.frontend.motion.animate`. |
| ContextPopup | Контекстная панель в переданной `point` с opener и возвратом фокуса. `point: null` закрывает панель с сохранением DOM до завершения исчезновения. `frontend.popup` context поддерживает `includeControls: true` для вложенных ссылок/кнопок; текстовые поля сохраняют native menu. |
| MediaDropDown | Выбор медиа через URL или загрузку файла. |
| Modal | Диалог с `trigger` или `open` и `onOpenChange`, overlay, focus boundary и доступным именем. `suspended` временно скрывает уже открытый диалог, сохраняя portal и state детей; активные focus/Escape/scroll lock отключаются. Вложенные диалоги наследуют suspension, настоящее закрытие уничтожает скрытое содержимое. `inheritSuspension` по умолчанию `true`; независимое решение может отключить наследование, но собственный `suspended` всегда имеет приоритет. `drag: { handle, margin }` задаёт селектор ручки и отступ от viewport в CSS px. `closeOn.ignoreWithin` оставляет клавиатурные события области, выбранной селектором. `scroll.overflow` выбирает `auto` или `hidden`. |
| ModalProvider | Стек модальных окон и программное открытие через `useModal`. |
| Tooltip | Краткое пояснение. Действие сохраняет собственное доступное имя. Активация триггера убирает подсказку до нового hover/focus; смена подписи не возвращает уже закрытую focus-подсказку. |
| TooltipScope | Подключает подсказки со scoped-настройкой к области интерфейса. |
| ActionInvocationProvider | Область обработки pending, ошибок и отмены прикладного действия. |
| ToastProvider | Очередь уведомлений через `useToast` или `toast`. `ToastOptions.content?: ReactNode` передаёт прикладное содержимое в `renderToast`; обязательный `title` остаётся читаемым fallback стандартной карточки. `viewport` задаёт top/right/bottom/left/align/z_index/gap/p/max_w существующего portal host; тип — `frontend.toast.provider.Props`. Очередь, dismiss и таймеры остаются у Provider. |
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
`collapse` props и `frontend.collapse.use`; `false` отменяет только предыдущий ход
этого collapse. `open`, control ref и browser-find принадлежат Disclosure;
прикладной код не дублирует expanded/id/ARIA панели. По умолчанию анимация сохранена.

По умолчанию об ошибке действия или отправки формы сообщает провайдер.
Для формы, которая сама показывает и адресные, и общие ошибки, укажи
`errorDisplay: 'inline'`. Пока форма открыта, провайдер не дублирует сообщение.
Результат остаётся `failed`, а ошибка доступна через `form.error`.
При размонтировании доставка провайдеру остаётся привязана к исходной сессии.

ActionInvocationProvider владеет собственным admission pool. Одинаковые
`admissionKey` внутри одной provider scope/identity разделяют pending до settlement,
включая unmount вызывающего контрола. Разные provider instances изолированы даже
при одинаковом `scopeKey`; standalone hooks имеют собственные pools. Session epoch,
identity и mounted guards по-прежнему подавляют устаревшую доставку callbacks/errors.

```tsx
import { frontend, Accordion } from '@delba/frontend';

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

`frontend.collection.use(definition, items, { activation: 'explicit' })` opts a multiple collection into deliberate selection: plain row clicks do not start a selection, while Ctrl/Meta, Shift, explicit menu commands and Ctrl/Meta+Space can. Existing collections default to `plain`. Once active, plain row clicks toggle; Ctrl/Meta+A operates only on the loaded items in active explicit selection. Nested controls and selected text remain independent.

Select pointer hover updates the active option without scrolling; keyboard navigation and opening may reveal the focused option within the existing viewport. The popup height accounts for panel borders. The caller retains its scrollbar/width options. Async completed data and errors are rendered independently of a skeleton exit timer.

Short Select lists use intrinsic option height within available viewport space. Only lists exceeding visibleOptions use the preferred row-count height budget. Rows may exceed trigger height.


## Draft values and navigation guards

`frontend.form.draft.use(initial, { baseline, normalize })` owns a working value and its
confirmed baseline when a product command owns the transaction. `snapshot()` keeps
File identity while copying plain containers. `receive()` refreshes untouched
paths, `commit(submitted, saved)` acknowledges the submitted snapshot without
erasing later edits, and `reset(value)` changes the owner identity's baseline.
`frontend.form.draft.equal`, `.snapshot` and `.reconcile` expose the same
value semantics. The full `frontend.form.use` retains its existing field and submit API.

`frontend.navigation.guard.Scope` groups mounted editors without adding DOM.
`frontend.navigation.guard.use(dirty)` returns `attempt`, `asking`, `confirm` and `cancel`;
the consumer renders the confirmation. `frontend.navigation.guard.attempt.use()` lets
the host request departure through those same guards. The hook installs
`beforeunload` only while dirty. Product refresh and permission policies stay in
the consumer.

`frontend.action.use({ action, concurrency: 'parallel' })` admits independent commands
while keeping pending until all active commands settle. Default concurrency is
`single`; an explicit `admissionKey` remains exclusive in either mode.

## Debug observations

The existing styled root and CSS-free client entry expose the same `frontend.beginFrontendSpan`, `frontend.observeNetwork`, `frontend.uniqueResourceTiming`, `frontend.observeDocumentNavigation`, `frontend.beginScreenOpening`, `frontend.observeBrowserWindow`, `frontend.reactRenderObserver`, `frontend.PerformanceBoundary` and `frontend.createFrontendDebugBridge`. The bridge is host-owned and disabled unless configured; it queues bounded browser observations and flushes through the supplied transport. It does not own trace identity, authorization or server measurements. Unique completed fetch timing is partial browser evidence; ambiguous matches are omitted. Document navigation reports actual loading and paint milestones without URLs or claiming SPA/data readiness.
