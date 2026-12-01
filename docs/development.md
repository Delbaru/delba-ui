# Разработка Frontend

## Preset CSS source checkpoint — 01.12.2026

The same utilities compiler emits `Preset.generated.ts` and
`du.g.module.css` (short generated basename). The latter replaces both the
former generated CSS Module and the earlier active Preset Sass module/partial,
not ordinary utility Sass. Host media queries come directly from the shared
responsive definition; receipt and CSS/TS version include these inputs.
Native CSS nesting shares one state predicate per tier. An explicit dependency
graph gives three property phases for the current schema; independent properties
share media wrappers and identical selectors can share declaration blocks only
if each property's order is retained. The complete-role/surface ordering,
root/field destination, canonical lane indices, field tokens, planner and
public JSX remain unchanged. Version schema 10 uses 48-bit base64url program
IDs, packed slot keys, interned raw keys/props/state maps, exact residual
typography vectors, and optional exact delivery aliases. Compact dynamic marker
names are selected from the actual CSS Module Fallback_3 export; stale Version
never admits aliases. Aliases share existing selectors, not a second registry,
and are limited by an estimated 16 KiB CSS+TS source budget. A full owner restart is required when migrating the
generated module path/schema; within the new schema version fencing continues.
Generated outputs and obsolete generated paths are not implementation/restart
inputs. The sole generated CSS Module is imported by Preset.ts.

See [Preset CSS: architecture and acceptance](preset-css-acceptance.md) for the
source proof, fixture, byte and CSSOM counters, browser comparison, and
acceptance gates. A smaller source file does not establish a smaller delivered
stylesheet: actual Next CSS Modules may lower nesting.

The compiler's existing generated files are reused only when a local ignored
receipt matches the full source/config/implementation fingerprints and every
output byte hash. A missing or changed output forces regeneration. Within a
watch session unchanged file AST facts are reused; cross-file evaluation is
recomputed so imports and deletions remain correct. Editing compiler
implementation requires restarting its dev owner; a stale loaded compiler
must not write a receipt for new implementation inputs. The spacing scanner
reuses per-file token inventory and invalidates on edits.

Local integration: utilities development watch runs in one Worker. Compiler
edits replace it after the previous Worker terminates, so imported dependencies
reload too; ordinary consumer edits retain the worker-local AST cache. A failed
replacement keeps event-based recovery watchers in the parent until an input
is repaired. Closing the owner removes those watchers and terminates the Worker.

`ui.navigation(id).useSelection(state => scalar)` reads one scalar from the
existing nearest navigation instance, returning `{ value, set, instance }`.
Use a boolean projection in repeated rows; commands, authorization and
publication remain with the same navigation owner. Existing `use()` is
unchanged.

Source-only delivery: Next CSS Modules, TypeScript (TS2590), exact responsive/state
cascade, HMR receipt invalidation, actual browser rendering and bundle/timing
acceptance require the local integration pass. Ordinary Sass remains in the
library; the Preset Sass phase is no longer an active dependency. Do not count
the previous WIP benchmark, algebraic size model or source fixtures as a
production PASS.


В текущей OS-first программе E1 (решение владельца 29.11.2026) все исполняемые
проверки перенесены в общий финал написания кода. По этапам выполняются source-review
и один цельный commit/push завершённого этапа в существующую work/refactor.
Это не runtime PASS и не разрешение публикации/main/stand/deploy; source-пакеты
и исходники тестов сохраняют все критерии последующей приёмки.

Перед изменением прочитай [архитектуру](architecture.md), профиль из
[AGENTS.md](../AGENTS.md) и типы публичного входа. Потребитель согласовывает
предметные требования отдельно. Изменение общей механики учитывает разных
потребителей. Изменение публичного договора включает миграцию вызовов
и обновление [каталога](components.md).

## Короткая памятка UI

Читай перед изменениями; перед сдачей пройди по пунктам весь diff, новые файлы и
затронутых потребителей. Правила относятся ко всему UI, включая переносимый код.

1. **Готовый механизм.** Сверь реальные exports, props и DOM. Button, Select,
   Checkbox, Accordion/Disclosure и collapse уже владеют своей механикой; не повторяй её.
2. **Props-first.** Поддержанное оформление задаётся props/preset. Недостающий общий
   API доводи у владельца библиотеки; предлагаемый API не выдавай за существующий.
   Адаптивный prop принимает скаляр для всех полос или явную тройку; `null`
   пропускает свою полосу. Array-valued shorthand вложен в тройку. Отдельный
   строгий договор typography/config — в [конфигурации](configuration.md).
3. **Ясная композиция.** Именованные function-компоненты; смысловые части в своих
   папках, JSX в return. Один владелец состояния; без passthrough-обёрток ради строк.
   Небольшой JSX оставляй прямо в return, даже если он повторяется в двух ветках.
   Не выделяй Avatar+Text и подобные несколько тегов в helper-компонент ради DRY;
   вынос требует самостоятельной ответственности, механизма или существенного блока.
   В return видна собственная иерархия layout и смысловых детей каждого компонента.
   Не прячь раскладку за дополнительными composition wrappers/JSX builders;
   ui-настройки выражай понятными объектами, общие defaults задавай у их владельца.
4. **Локальные пресеты.** Простая роль — TSX/module.scss/index; пресеты в TSX,
   без отдельного presets.ts и переименования в defaults. До шести осмысленных видов;
   косметические дубли объединяй.
5. **Чистый SCSS.** Nestify по реальному DOM; portal имеет собственный корень.
   Удаляй пустые дочерние классы вместе со ссылками; не импортируй module.scss соседей.
6. **Читаемый формат.** Именованные объекты config/tones/presets и вложенные slots/states —
   по свойству на строку; короткие тройки inline; цепочки условий — по условию на строку.
   В JSX с несколькими пропсами каждый prop занимает отдельную строку
   (`singleAttributePerLine: true`); компактный API не требует плотной записи тегов.
7. **Целевое поведение.** Пройди props/ref/events до DOM: один opener, клавиатура,
   focus, ошибки, отмена и изоляция экземпляров. Сверь все затронутые вызовы.
8. **Честная сдача.** Перенос не считай удалением кода. В evidence назови просмотренные
   пути, оставшиеся нарушения и отложенные проверки; source review не означает runtime PASS.
9. **Один целевой API.** В согласованном полном рефакторинге мигрируй затронутых
   consumers и удаляй заменённые входы, aliases, fallback и compatibility adapters.
   Старые тесты переводи на новый контракт, не сохраняй ради них legacy реализацию.
   В текущем SOURCE ONLY временная неработоспособность допустима; проверки отложены.
   Для компактности предлагай улучшения самой библиотеки и считай их стоимость
   вместе с сокращением потребителя; новая обёртка или перенос не равны экономии.

Это авторский договор и обязательный проход по diff, а не обещание, что текущий
форматтер уже реализует каждый пункт. Памятка не меняет действующие разрешения
на реализацию, проверки и Git-действия; режим определяет раздел приёмки.

## Публичный компонент

Простая публичная роль по умолчанию состоит из трёх файлов. Это основной
авторский договор проектных D-компонентов:

```text
Name/
├─ Name.tsx
├─ Name.module.scss
└─ index.ts
```

- `Name.tsx` показывает композицию, связь props с DOM и действия компонента;
  небольшие публичные типы и локальные пресеты находятся здесь на уровне модуля.
- `Name.module.scss` хранит собственные стили по [договору композиции](architecture.md#композиция-и-оформление).
- `index.ts` явно определяет публичные экспорты папки.

Не создавай пустые .types/.config ради шаблона. В библиотечном примитиве
отдельные types/config/model/hooks оправданы собственной содержательной
ответственностью; проектная роль не прячет за ними сложный авторский фасад.
При миграции D-роли удаляй заменённые файлы и обновляй consumers без compatibility
прокладок. Существенные части имеют свою папку, TSX/module.scss/index и не
импортируют module.scss родителя или соседа. Публичный prop сохраняет TS, DOM и
accessible контракт одновременно, включая refs, handlers, focus, SSR и reduced motion.

Не более шести локальных визуальных пресетов на компонент. Записывай поля
непосредственно в каждом пресете, без common-спредов, промежуточных sizes и
AXES/SCALES/defineSkin/useSkin/skin helpers в авторском коде D-роли. Типизируй
таблицу публичным `ButtonPresets`, `InputPresets`, `FlexPresets` и аналогичным
типом владельца. Preset содержит визуальные props и states; события, refs,
данные и native attributes принадлежат экземпляру.

У составного пресета смысловые объектные слоты, например
`{ button: { preset: 'secondary' }, icon: { preset: 'control' } }`.
Часть получает defaults, затем явные overrides; именованные пресеты частей
переиспользуются. Связанные параметры группируются в объект. JSX остаётся в
return; модели/hooks выделяются для настоящего механизма, не для скрытия JSX.
Поддержанные props имеют приоритет перед собственным SCSS; minW/grow/shrink
добавляются для конкретной задачи раскладки. Полный договор композиции —
[архитектура](architecture.md#композиция-и-оформление).

Имя каждого файла соответствует фактическому имени компонента. Папка
`RichText` содержит файлы `LexicalText.*`, папка `RichTextarea` —
`LexicalTextarea.*`. Публичные составные части, например Accordion.Item,
имеют свой набор файлов и экспортируются через владельца.

Общие принципы композиции и ответственности действуют для публичных компонентов Frontend.
Общие интеракции, состояние и эффекты используют механизмы ядра там, где
позволяет настоящий DOM. Точки входа и примеры есть в [каталоге](components.md).

## Тестовые исходники и контур

Весь тестовый исходник, включая tools и type-test, хранится в корне
`tests/<Domain>/unit` или `tests/<Domain>/integration`. Домен называй по
владельцу поведения. Fixture рядом с набором тестов. Домен `Tools` владеет
тестами генерации, правил и команд, исходники команд остаются в `tools/`.
Type tests входят в свой домен, runtime discovery их не исполняет.

Frontend использует Next и React. Проверки библиотеки работают с полным
`starterFrontend`; приложение запускает свой runner с собственным config.
Generated source checkout принадлежит активному config. Проверки с разными
settings выполняются последовательно, после смены контекста подготавливаются
нужные проекции. Правила проверок не создают baseline. См. [конфиг](configuration.md).

После разрешения `pnpm --filter @delba/frontend check` запускает library gate.
Скрипты `test`, `typecheck` и `boundary` дают более узкий охват.
Команды `delba frontend check` и `delba frontend test` получают settings
из Toolkit; `check` проверяет потребителя, тесты приложения принадлежат его модулю.
`@delba/frontend/verify` предоставляет runNode/runNodeTests/runSteps для явных
адаптеров. Аргументы и объём бери из [package.json](../package.json) и
[module actions](../tools/module.mjs).

## Приёмка

Текущий согласованный пакет SOURCE ONLY в существующей `work/refactor`.
Разрешены исходники, дифф и исходники тестов. Запуски tests, lint, types,
build, браузера, native/DB, validators и CLI gates ждут отдельного разрешения.
Сохраняй чужой diff. Baseline перед новым пакетом сохранён отдельным разрешением
владельца (Frontend `3adafe6`, OS `9e038402`). Последующие правки остаются unstaged
в Changes для просмотра. Новые commits/push, gates, новые ветки,
публикация пакета и deploy этим разрешением не охвачены. Source review и
наличие generated files не подтверждают выполненный runtime check.
При чтении исходников сверяй ответственность файлов, импорты и тип каждого объявленного
эффекта с его фактическим подключением к DOM.
Тот же порядок приёмки действует для общих календаря, выбора и прокрутки.
Сверяй клавиатуру, повторный выбор даты, смену scope при отметках, частичный
отказ записи и независимость прокрутки окна и контейнеров.

После разрешения закончи независимый пакет и выбери адресные проверки.
Общая проверка зависит от готовности стыков. Для UI проверь сборку и доставку
CSS в Next, viewport и реальные экраны разных потребителей. Ручная приёмка
включает реальный ввод, клавиатуру, фокус, клики, скролл, порталы, длинные/пустые
данные и изменённые состояния. Для замеров используй одинаковые сборку,
viewport, данные и состояние. Для запуска и ручной проверки применяй общие
delba-launcher и delba-browser. Playwright и отдельный Vite browser harness
исключены из контура.

delba-verify задаёт общий порядок. Исправляй причины и повторяй упавшие
и затронутые проверки. Сохраняй проверяемый договор у владельца, результаты запуска —
во внешнем delba-plan. История прежней документации доступна в Git.

## Подтверждённые ошибки

Callback ref может повторно установиться в React StrictMode раньше effect,
который вызывает `resume()`. Disposed LayoutStore раньше записывал host в активный
`element` без observer; последующий `resume()` пропускал reattach того же узла.
Теперь disposed `attach()` сохраняет только `resumeElement`; активный host,
ResizeObserver и resize listener устанавливаются вместе при `resume()`.
Проверять dispose → ref null → ref host → resume → ResizeObserver/window resize
→ detach, включая отсутствие восстановления явно отсоединённого узла.
Регрессия: `tests/Layout/unit/Store.test.ts`; связанные Layout/Navigation — 45/45.
OS consumer дополнительно проверяет React.StrictMode hidden/reveal и реальный resize.

Standalone library tests не могут рассчитывать на visual inventory приложения:
без исходного JSX с native `h={56}` генератор не выпускает локальный
`height_56`, а без preset со states нет prepared surface для проверки fast path.
Это давало отказы `native-ownership.test.ts` и `Preset.test.ts` при штатном
`starterFrontend`, хотя consumer inventory мог скрывать пробел. Сценарии теперь
объявлены в `tests/Styles/fixtures/native-ownership.tsx` и
`tests/Preset/fixtures/prepared.tsx`; существующий scanner читает fixture-файлы,
а assertions сохраняют прежние геометрию, state tiers и запрет planner sorting.
Проверка: `node tools/check/test.mjs` после штатной подготовки standalone config;
для адресного повтора — Node test runner с `tsx`, `unit-runtime.mjs` и обоими
указанными test-файлами. Generated projections вручную не дополнять.

Next 16.4 Custom Server устанавливает `__NEXT_DEV_SERVER` перед загрузкой конфига,
но native `loadEnvConfig` восстанавливает ранее сохранённый `@next/env.initialEnv`.
Наш предварительный ENV adapter создавал этот снимок без dev-маркера: после сброса
RouteModule считал dev-страницу production и искал отсутствующий
`.next/dev/required-server-files.json`, возвращая HTTP 500. `prepareNextEnvironment`
теперь сохраняет маркер в initialEnv для `NODE_ENV=development` и удаляет его для
остальных режимов. Это версионная деталь native Next adapter, не настройка экранов
или Launcher. Проверка: `node --test tests/Tools/unit/next-env.test.mjs` из Frontend,
затем старт custom server потребителя через Launcher и открытие `/login` в браузере.
ENV regression проверяет native reset и отсутствие dev-маркера в production;
секреты и dotenv cascade по-прежнему проверяются соседними сценариями.

После перехода на единый workspace в `delba-frontend/node_modules` оставались
старые peer-junctions `@lexical/react` и `next`, отсутствующие в importer текущего
lockfile. `pnpm install --frozen-lockfile --offline`, в том числе с `--force`, их
не удалял. Host и RichEditor получали разные физические экземпляры контекста
Lexical, поэтому дочерний редактор падал с `cannot find a LexicalComposerContext`.
Коррекция окружения: при остановленном сервере удалить только подтверждённые
устаревшие junction-ссылки, сохранив package store и исходники; peers разрешаются
из корня workspace. Проверка: `createRequire` из host и Frontend разрешает
`@lexical/react/LexicalComposerContext` в один путь; после Launcher start рабочий
экран и Composer открываются без этой ошибки. Не добавлять alias или второй Provider
ради маскировки двойной установки. Версии и lockfile для такого восстановления
не меняются.

Action admission хранился в module-global pool: независимые Provider с одинаковыми
scope/identity/admissionKey могли блокировать действия друг друга. Pool теперь
принадлежит экземпляру ActionInvocationProvider; standalone hook владеет локальным
pool. Session epoch и ticket guards сохраняются. Воспроизводимый тестовый исходник:
`tests/Action/unit/Admission.test.ts`, сценарий независимых provider pools.
Его запуск и React Provider mount/StrictMode приёмка отложены режимом SOURCE ONLY.

Hook guard распознавал только прежние factories и пропускал новый импортируемый
`os`. Он теперь отслеживает named/namespace imports, aliases и приватные SDK
factories. Воспроизводимые fixtures rules-of-hooks содержат conditional,
early-return, alias и computed вызовы `os.*.use`; выполнение отложено SOURCE ONLY.

Author `display: flex` перекрывает UA-оформление HTML hidden. Общий base reset
теперь скрывает `[hidden]`, сохраняя `hidden="until-found"` для browser find/collapse.
Воспроизведение после снятия SOURCE ONLY: Flex/Button с hidden не занимает места
при любом layout prop, until-found находится браузером и раскрывается владельцем.
Source contract находится в `src/core/_base.scss`; визуальная проверка не запускалась.

При переходе adaptive props на scalar/тройку прежнее авторское правило продолжало
требовать literal tuple и отвергало новый публичный scalar. Типы, runtime, extractor
и оба AST-входа правила теперь используют один договор. Воспроизводимые source
контракты — `tests/Core/unit/visual-contract.type-test.ts` и
`tests/Tools/unit/check/responsive-value.test.ts`: scalar разрешён, короткая тройка,
голый shorthand и undefined/hole запрещены. Выполнение отложено SOURCE ONLY.

### Проверенный урок Tooltip — 30.11.2026

Dismiss при активации anchor должен сбрасывать hover и focus-open, сохраняя
нативный клавиатурный focus. Иначе Tooltip снова появляется поверх только что
открытой панели, особенно после смены label. useTooltip хранит dismissal текущего
focus; новый focus разрешает подсказку заново. Popup передаёт click в тот же
владелец lifecycle, без отдельного таймера/overlay. Воспроизводимые проверки:
OS DTooltip.lifecycle и реальная композиция Workday DMenu/DTooltip/Icon;
адресный набор menu/context/tooltip 14/14 и новый composition regression 1/1.
Браузер: hover настоящим курсором, открытие Chat/Workday и отсутствие Tooltip;
Escape сохраняет возврат focus. Рефакторинг Preset Engine для этого не нужен.

## История приёмки промежуточного Preset (30.11.2026)

Ниже описан заменённый fragment engine с бюджетом 64 slots. Эти ограничения
не задают контракт текущего CSS-first compiler; его механизм описан ниже.

Пакет создаётся поверх `7c19ed58314fec269543cc5116b567473b2a3d72` отдельно от
активного UX WIP Codex. Сборка/наблюдатель существующего Frontend Generator
пишут `Preset.generated.ts` и `_preset-generated.scss` вместе с прежними
utilities, generated файлы не коммитятся. У нового механизма есть конечные
лимиты: 64 compiled slots после локальной приёмки, 12000 кандидатов и до 12 вариантов на anchor.
Не использовать эти лимиты как новые продуктовые настройки.

Source-приёмка: точные blob исходники `PresetPlan`, `PresetFragments`,
`tools/utilities/presets` компилировались TypeScript 5.8.3 в изолированном
Node 22.16. В первом probe 7/7 на selector/compiler с тестовым источником
нормализованных слотов, во втором 5/5 на реальном планировщике с тестовым
registry/theme. В малом fixture 12 логических slots → 3 compiled groups,
0 динамических slots. Это не реальный замер SSR DelbaOS. Проектная Sass/Next
сборка и браузерная эквивалентность НЕ выполнялись: Sass не установлен,
установка npm в изолированном окружении недоступна.

Последующий gate на фактическом локальном checkout:
1. Сохранить UX WIP и проверить пересечения с этим пакетом; не возвращать
   popup/scroll/визуальные исправления к прежнему коду.
2. Выполнить существующую генерацию, typecheck и затронутые Preset, Tools
   utilities и Text tests; проверить реальное CSS Modules именование :is,
   Sass, root/field, explicit/hover/disabled, shorthand, null bands, nested
   composition и HMR. Не считать проверку generated TS за browser PASS.
3. Сравнить тот же Button+Text и типичные D-элементы в одной геометрии,
   обеих темах и трёх bands: outerHTML bytes, classes, inline declarations,
   SSR hydration, CSS raw/gzip, manifest/JS size, style recalculation,
   resolver CPU и Click → Shell/Data Ready (1x/4x/6x). Зафиксировать сборку.
4. Не принимать ухудшение cascade/ARIA/keyboard/visual или перенос большого
   DOM payload в непропорционально тяжёлый CSS/JS. При необходимости
   уменьшить compile budget или скорректировать стратегию; fallback обязателен.
   Обычные native utility-классы и fallback per-band ещё не полностью
   устранены. Полный отказ от inline-style и ускорение всей OS не заявляются.

### Проверенный урок author checker — 30.11.2026

Лимит шести пресетов считает именованные варианты, а типизированный объект
`NonNullable<ComponentProps['preset']>` — одним пресетом независимо от числа props.
Композиция готовых компонентов без native JSX и импортов stylesheet не требует
искусственного пустого SCSS; native host и реальный импорт сохраняют проверку
модуля. Проверка: `tests/Tools/unit/check/d-component-anatomy.test.ts` различает
один плоский preset, семь вариантов, композицию, native host и отсутствующий импорт.

### Проверенный урок compiled Preset CSS — 30.11.2026

Лимит 2400 slots ограничивал manifest, но фактические 1177 slots увеличивали
сжатый Preset CSS с 142155 до 286882 байт: каждый fragment повторялся в
root/field и media/state selectors. Внутренний бюджет уменьшен до 64 slots;
одиночный fallback marker выводится без лишнего `:is`, сохраняя specificity.
Изолированная Sass-проверка на исходниках OS: 3132235 raw / 147874 gzip
против 3096027 / 142155 исходной версии; runtime fallback сохраняет остальные
значения. Это ограниченная компиляция, а не нулевой рост CSS или гарантированное
ускорение приложения. Воспроизводимая проверка: Tools utilities/presets проверяет
бюджет, selectors и field destination; одинаковая OS generation и Sass compile
подтверждают стоимость CSS. Не повышать бюджет только ради снижения inline props.

### Проверенные уроки локальной интеграции — 30.11.2026

Matcher compiled fragments не должен создавать Map и сортировать все slots,
когда среди них нет admitted anchors. Сортировать только anchors; при отсутствии
defaults не создавать пустой base-tier. Проверка: Preset/Text/utilities 29/29,
с сохранением fallback, missing classes, null bands и root/field cascade.

Non-client App page может импортировать точный публичный server/Resource;
src/module.ts владеет test actions и может загружать только tests/metadata.
Не расширять эти исключения на client pages, private Resource и fixtures.
Проверка: boundary tests 5/5 и полный архитектурный AST-step без ошибок.

### Проверенный урок CSS-first paint — 30.11.2026

После переноса бокса у настоящего SVG Icon оставался inline color из
`iconStyles.resolve`; у LexicalTextareaField цвет повторно передавался через
`style={{color}}`. Причина — второй владелец того же оформления в финальном
DOM, который не виден по одному удалению boxLayout. Убраны вычисляемые дубли;
явный пользовательский style, frame/link, fill/stroke/rotation и отдельные
каналы геометрии полей сохранены. Placeholder и feedback сохраняют свои цвета.

Воспроизведение: `node --import tsx --import ./tools/check/unit-runtime.mjs --test
tests/Styles/unit/native-ownership.test.ts` — 5/5; существующие Icon render
tests — 7/7. Проверяется настоящий SVG с w/h=16, отсутствие inline у простого
Icon, сохранение style.color и compiled color редактора. Img в этом наборе
проверяется через настоящий useImg model/resource probe; Next renderer требует
отдельной сборки и браузера.

## CSS-first Preset compiler — договор от 30.11.2026

Существующий `tools/utilities` выпускает `Preset.generated.ts` и
`du.g.module.css` (01.12: сначала `Preset.generated.module.css`, затем
короткое имя; оба заменили `_preset-generated.scss`):
прямые CSS-декларации, конечные literal-планы и готовые программы ролей. Отдельного генератора, ручной регистрации и runtime cache нет.
Источник определяет tier: preset/defaults и их spreads — base/native states,
props экземпляра — explicit/explicit states; общий объект может иметь оба назначения.
Неразрешимые значения сохраняют один канонический dynamic fallback.

Prepared admission проверяет содержимое и полный набор визуальных ключей,
а не identity объекта. Принятая программа не форматируется и не сортируется
при render. Composition лениво восстанавливает текущие индексированные программы
и объединяет свежие декларации по band/tier/property. Null не превращается
в desktop fallback. Явный пользовательский style сохраняется.

Статические программы используют global классы с namespace поколения;
root/field и fallback markers также глобальные. Fallback marker и private
CSS-переменная имеют общий schema token; composition декодирует его индекс.
Цельные ROLE/SURFACE программы выводятся блоками упорядоченных деклараций,
сгруппированными по target/tier/band. Их IDs удалены из прежних правил по
свойствам; индивидуальные instance utilities сохраняют канонический порядок.
SURFACE допускается только при точном покрытии всего итогового destination
plan. ROLE должен покрывать целиком те base/native tiers, которые выводит;
неполные сочетания с неизвестными shorthand остаются в canonical fallback.
Один локальный `Version_<hash>` в реальном CSS Module подтверждает соответствие
CSS и manifest; несовпадение оставляет декларации canonical fallback.
Field-значения с `var(...)` вычисляются на корне через выборочные stylesheet-only
tokens: это сохраняет семантику при переопределении токена внутри поля.
Неизвестные значения и небезопасные CSS-wide keywords остаются динамическими.
`PresetFragments.ts` удалён; второго resolver нет.

Генератор специализирует фактические wrapper presets, defaults и порядок
JSX props/spreads. Конечные обращения к массивам и шаблонные строки сохраняют
связь повторённых bindings; связанные boolean-условия имеют общий truth graph.
Проверка raw-доказательства предшествует регистрации CSS программы.
Неподтверждённые и чрезмерные комбинации безопасно остаются динамическими.

Проверка промежуточной compact-atomic версии: actual Next/Sass build и прямой
TypeScript check прошли. На одинаковом production inventory общий CSS gzip
196 842 → 195 514 Б, JavaScript gzip 903 805 → 901 762 Б; raw CSS +0,15%.
Финальный каскад: 9 408 computed CSS сравнений, ноль расхождений и ошибок.
Изолированный dynamic benchmark показал нестабильный рост времени; до
выяснения причины это не доказательство принятой runtime-производительности.
Владелец отклонил этот вариант: реальная ссылка Project сохраняла множество
property-классов и повторяла динамическую рамку по breakpoint. Бюджеты
изолированных примитивов не заменяют приёмку реальных D-ролей и потребителей.

### Проверенный урок CSS Module version proof

Дополнительный unit-parser для ICSS `:export` скрыл неподдерживаемый Turbopack
синтаксис: Sass/unit checks проходили, actual Next build сообщил parsing warning.
ICSS и специальный parser удалены; proof использует обычный локальный класс
с непустым правилом, который не добавляется в DOM. Пять затронутых проверок
Sass/prepared/stale CSS прошли. Исполняемая приёмка включает actual Next build
и проверку нулевых inline у статического элемента: unit projection её не заменяет.
