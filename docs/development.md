# Разработка Frontend

## Граница source package и browser reports — 04.12.2026

Сохранённые локальные `test-results/` и `tools/browser/.test-results/` не были
исключены из Git/source package. Предварительная упаковка VPS остановилась до
создания пакета из-за трёх оставшихся отчётов. Файлы требовалось сохранить.
У Frontend нет `.npmignore` и `package.json.files`; actual `npm pack --dry-run`
подтверждает fallback на `.gitignore`. Добавлены только два точных исключения:
`/test-results/` и `/tools/browser/.test-results/`. Исходники `tools/`, `src/`
и ресурсы не исключаются целиком; отдельная конкурирующая npm policy не добавлена.

Воспроизведение: три синтетических report probes по тем же относительным путям
попадали в actual `npm pack --dry-run --json --ignore-scripts` до изменения;
после изменения исключены только они (1058 → 1055 файлов). Публичные exports,
инструменты, стили и icon assets остаются в inventory. Оригинальные три отчёта
в checkout потребителя не менялись: SHA-256 и длины до/после совпали. Probes
оставлены локально под ignored directories; удаления и перемещения не выполнялись.
Runtime и полный библиотечный suite не повторялись: изменена только упаковочная
граница. Evidence: внешний `frontend-consolidation-20261204/packaging/`.

## Консолидация: registry и остаточные projections — 04.12.2026

После переноса generated outputs в `<root>/.delba/frontend` прежний игнорируемый
`src/core/Navigation/Registry.generated.d.ts` оставался входом `**/*.ts`.
Его augmentation `./Definition` создавал прежний локальный Registry и workspace
IDs становились `never`, хотя новый публичный Registry содержал поля. Исправление:
исключить прежний declaration из owning tsconfig, текущий registry импортировать
через `#frontend-generated`, а генерируемое augmentation адресовать существующему
публичному `@delba/frontend/navigation`. Новый Registry владелец — этот pure entry;
Definition использует его тип. Дополнительный `/navigation/definition` не нужен.

Воспроизведение: `tests/Tools/unit/navigation-registry.test.mjs` проверяет непустой
consumer registry с `skipLibCheck:false`, enum и unknown-ID rejection; отдельный
fixture оставляет синтаксически неверный старый declaration и требует, чтобы
компиляция игнорировала его, но включала текущий импортируемый output. Оба теста
PASS; общий typecheck после исключения PASS. Ambient import aliases не могут
ссылаться через type-only reexport: Registry projections используют type query
к объявлению владельца. Старый ignored output не удалялся и не правился вручную.

Два source assertions Preset всё ещё требовали относительные CSS imports после
переезда output. Их перевели на `#frontend-generated/Preset/*`, сохранив проверку
порядка общего и canonical stylesheet. Генератор и CSS cascade ради тестов не
менялись. Source checker также выявил одну строку RichEditor с несколькими props;
JSX приведён к одному prop на строку без изменения runtime.

Для workspace typecheck используй `node tools/check/typecheck.mjs` с cwd Frontend.
Исторический CMS запуск `pnpm -C delba-frontend typecheck` начал установку peer
dependencies во вложенном workspace; установка принадлежит общему root. В текущей
приёмке package-manager install не запускался.

## Текущая миграция DX v2.1 — 04.12.2026

Действующий контракт, база `84d5dcb`, границы внешних consumers и порядок
приёмки описаны в [ledger миграции](migration-dx-2.1.md). Ниже сохранены
исторические checkpoint и проверенные уроки с их исходными ревизиями. Их
старые имена props и exports не являются API новой версии; прежние PASS
не переносятся на новый diff без проверки существенных входов.

Публичный namespace — `frontend`, типы принадлежат semantic owners. Примитивы
не содержат продуктовых sizes/variants; visual props используют snake_case,
числа layout — RPX, native React/CSS/DOM контракты сохраняют имена платформы.
Motion и Collapse подключаются через единственный `frontend` prop. Managed
операции подключаются явно через Action, native callbacks остаются callbacks.

Prettier, его plugin и module action `format` удалены. Source checker JSX,
TypeScript, ESLint, import boundaries и library gates остаются. Не устанавливать
вместо Prettier другой форматтер и не редактировать generated projections вручную.

### Урок массового source rename: собственные ключи словаря

При миграции 04.12 обычный объект mapping читался как `mapping[token]` без
проверки владения ключом. Идентификаторы `toString` и `toLocaleString` получили
унаследованные функции Object.prototype; скрипт вставил их native source в
четыре файла. Исправление: перед подстановкой проверять `Object.hasOwn`,
отдельно сохранять native CSS/DOM keys; повреждённые tokens восстановить по
исходному HEAD, сохранив остальные изменения. Воспроизведение: mapping с
одним visual key не должен считать `toString`/`constructor` переименованием.
После коррекции отсутствие `[native code]` в `src/` проверяется поиском,
синтаксис и типовые контракты — общим TypeScript gate (04.12: PASS).
Результат unit/runtime приёмки фиксируется отдельно в ledger миграции.

### Урок type namespaces и проверки scaffold — 04.12.2026

Парсер принимал `export import type X = Owner.X`, но TypeScript checker
отклонял его с TS1392. Простая замена синтаксиса давала TS1379 при ссылке
через type-only reexport. Исправление: ambient namespace с обычным import alias
на фактическое объявление владельца. Box/flow содержат единственную декларацию
`Props` в собственном type namespace. Проверка: общий `node tools/check/typecheck.mjs`
прошёл; Public type contract требует ошибку при runtime-доступе к `frontend.button`
и `frontend.layout.box`. Изолированный compiler proof подтвердил отсутствие
этих объектов в emitted JS. AST parse не заменяет проверку типов и emit.

Scaffold checker требовал пустые config у Flex/Grid/GridItem. Вместо возвращения
пустышек существующий inventory фиксирует реальную ответственность configuration.
У этих трёх примитивов config не требуется; types и stylesheet остаются обязательны.
Проверка: `node --import tsx --test tests/Tools/unit/check/component-anatomy.test.ts`
— 17/17; отрицательные cases сохраняют ошибки для пропавших Button config,
Flex types и GridItem stylesheet.

## Порядок слоёв standalone Preset CSS — 01.12.2026

Generated stylesheet и runtime surface могли первой объявить `ui.utilities`,
до загрузки `tokens.global.scss`. Поздний список слоёв не переставляет уже
зарегистрированный слой: `ui.base` с native `h1` (40) мог перекрыть явный
`fontSize=20`, хотя класс и декларация 20 присутствовали в production asset.
Оба Preset emitter теперь выводят общий canonical prelude перед utilities.
Source regression сохраняет прежние declaration bytes и требует prelude до
первого блока. Воспроизведение: загрузить standalone preset CSS раньше tokens,
затем сравнить native `h1` с явным размером; порядок base → utilities должен
сохраняться. Новые тесты и браузерный сценарий в этом пакете не запускались.

## Native nesting и итоговый Preset CSS — 01.12.2026

Факторизация исходного CSS через nesting не гарантирует уменьшения CSS,
который получает браузер. Локальная приёмка `32975a9e` показала разворачивание
2 703 вложенных правил: production Preset уменьшился лишь с 3 554 400 до
3 364 283 raw bytes, gzip вырос. Текущие browser targets не поддерживают nesting;
отключать преобразование ради размера нельзя без изменения договора.
Проверять нужно фактически запрошенный post-module asset, его CSSOM и стили
на одинаковых входах. Метод, результаты и следующий шаг —
[Preset CSS: приёмка](preset-css-acceptance.md).

## Скроллбар при раскрытии Select — 01.12.2026

Dropdown анимировал высоту surface с вложенным `overflow:auto` списка Select.
На промежуточных кадрах список сжимался и показывал скроллбар даже при трёх
вариантах. Теперь clip-анимация происходит у внутреннего контейнера, а surface
сохраняет естественную высоту; после завершения overflow снова виден.
Проверка исходного контракта: Select surface 2/2 и Sass compile PASS.
Пиксельный результат остаётся для проверки владельцем.

## Очередь быстрого ввода — 01.12.2026

В `ui.edit` режим `continueOnEnter` позволял вводить следующий текст до ответа
сервера. Однако blur/save первого пункта обходил очередь Enter: поздний ответ
сбрасывал новый черновик, а второй Enter мог запустить параллельную запись.
Все способы подтверждения одного редактора теперь проходят через одну очередь
снимков; ответ меняет только свой снимок. Воспроизведение: blur пункта A →
ввести B → подтвердить A → B остаётся; Enter B до ответа A не запускает
параллельную запись. `tests/Edit/unit/EditSession.test.ts`: 18/18.

## Контекстное меню у нижней границы — 01.12.2026

Для панели с `anchorPoint` доступная высота — всё видимое пространство
внутри пересечения viewport и owner boundary, поскольку меню может сдвигаться
выше точки клика. Прежний расчёт остатка под курсором создавал лишний скролл.
`useAnchoredFloating` публикует `--floating-available` до измерения панели;
панель использует эту переменную как max-height. Обычные anchored dropdown
сохраняют доступную высоту на выбранной стороне якоря.
Проверка: `tests/Hooks/unit/pointMenuHeight.test.tsx`, низкий клик и уменьшение
owner boundary: первый замер уже ограничен, панель остаётся внутри границ.
Это проверка геометрического контракта в JSDOM, не визуальная приёмка.

Дополнение source-only: обычный anchored dropdown перед выбором стороны также
измеряется с ограничением по полной видимой высоте владельца. Старый или
унаследованный `--floating-available` мог заранее ужать панель до остатка под
кнопкой; уже сжатая панель не переворачивалась вверх. После выбора стороны
публикуется её доступная высота и повторно измеряется итоговая геометрия.
Воспроизведение: меню у нижней панели и вложенный список исполнителей открываются
в сторону свободного пространства, включая повторное открытие и resize.
Новые исполняемые проверки не запускались по поручению владельца.

Popup сохраняет Dropdown смонтированным при закрытии: `ContextPopup.point=null`
и `open=false` проходят через существующий presence/Motion до удаления контента.
Без этого условный JSX удалял панель раньше exit-анимации. Dropdown по умолчанию
использует короткое appearance open/close; явный `panel.animate` заменяет эффект.
Воспроизведение: открыть/закрыть click, hover и ПКМ меню, повторно открыть во время
исчезновения, затем Escape; reduced motion сохраняет конечное состояние и фокус.
Эти сценарии также остаются непроверенными.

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
   В SOURCE ONLY проверки отложены; действующая миграция DX v2.1 проходит
   исполняемую приёмку после готовности связанного source-пакета.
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
таблицу через `frontend.preset.Map<frontend.button.Props>` и аналогичный
контракт владельца. Preset содержит визуальные props и states; события, refs,
данные и native attributes принадлежат экземпляру.

У составного пресета смысловые объектные слоты, например
`{ button: { preset: 'secondary' }, icon: { preset: 'control' } }`.
Часть получает defaults, затем явные overrides; именованные пресеты частей
переиспользуются. Связанные параметры группируются в объект. JSX остаётся в
return; модели/hooks выделяются для настоящего механизма, не для скрытия JSX.
Поддержанные props имеют приоритет перед собственным SCSS; min_w/grow/shrink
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

### Windows aliases и размеры native frame — 07.12.2026

Wildcard alias подставлял `/` из import в абсолютный Windows target с `\`.
Смешанный путь не совпадал с native путями scanner в `known`: импортированные
`controls.buttonLarge` становились неизвестными, поэтому frame Icon получал
класс `w_56` без CSS. Это не flex-shrink и не конфликт Preset: реальные native
root/min/max mappings работали в минимальном fixture с относительным импортом.
`createSourceResolver` теперь нормализует подставленный target через `path.resolve`
перед проверкой `known`, сохраняя запрет на источники вне scan.

Регрессии `tests/Tools/unit/utilities/generate.test.ts`: absolute tsconfig target,
nested alias, slash/dot paths, relative/index imports и actual Icon owner с
независимыми размерами frame/glyph. Адресный Node harness: 14/14 PASS.
VSEDOC `site/tests/theme/hero.spec.ts` отдельно проверяет реальный квадратный frame
56×56 / 40×40; ведущий подтвердил браузерную приёмку: 8/8 PASS.

### Registered transform identity и отражение Icon — 07.12.2026

`--perspective3d-transform` был зарегистрирован с `initial-value: none`.
Поэтому fallback в `var(...)` не срабатывал, а строка IconGlyph становилась
`none rotate(...) scaleY(...)`: недопустимый transform отменял и rotate, и flip.
Неактивный слот теперь содержит единичную матрицу; активный perspective продолжает
записывать собственный transform, сохраняя композицию функций.

Регрессия VSEDOC `site/tests/theme/hero.spec.ts` проверяет геометрию точки/крючка
иконки и actual CSS matrix: отражение в покое, сохранение flip при translateX,
затем композицию с rotate 90deg. Ведущий выполнил браузерный набор Hero: 8/8 PASS,
включая эту проверку на реальном production CSS.

02.12.2026: `assert.deepEqual(events, [])` в новом layout-read тесте сужал
изменяемый массив до `never[]`, и последующий callback с `events.push('late')`
не проходил standalone TypeScript. Assertions теперь сравнивают снимок
`[...events]`, сохраняя проверку порядка и тип изменяемого журнала. Проверка:
standalone `tsc --noEmit -p tsconfig.json` и адресный layout-read test.

`useTextOverflow` наблюдал `data-state` предков, хотя `stateProps` и Preset
используют атрибут `state`. Смена унаследованной типографики через состояние
не перемеряла переполнение при неизменных тексте и размере input. Фильтр
MutationObserver теперь включает `state`. Регрессия:
`tests/Hooks/integration/useTextOverflow.dom.test.tsx` меняет и удаляет состояние
предка через `stateProps`, сохраняет тот же input и clientWidth и проверяет
отложенное обновление overflow без ResizeObserver/input событий.
Тот же observer ошибочно считал временный сброс React атрибута input.name
изменением геометрии: clean render снова запускал измерение. Теперь первый
oldValue каждого атрибута в batch сравнивается с его итоговым значением;
изменение и восстановление атрибута без итоговой разницы не инвалидирует layout.
Регрессия сохраняет проверку clean render и отдельный batch class → remove.
Воспроизведение: `node --import tsx --import ./tools/check/unit-runtime.mjs --test
tests/Hooks/integration/useTextOverflow.dom.test.tsx`.
Локальная проверка 02.12.2026: 1/1 PASS; браузерная геометрия этим JSDOM-тестом
не подтверждается.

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

### Проверенный урок параллельной проверки генератора — 01.12.2026

Frontend typecheck читает `Preset.generated.ts`, который utilities-генератор
перезаписывает при проверке. Одновременный запуск OS lint и Frontend typecheck
поймал файл в промежуточном состоянии и дал ложные ошибки типов. Повторный
Frontend typecheck после завершения генерации прошёл (exit 0). Эти проверки
запускать последовательно, когда обе затрагивают один Frontend checkout.

### Проверенный урок CSS-инспекции — 01.12.2026

Широкий parent с тысячами вложенных marker rules резко удорожает
`CSS.getMatchedStylesForNode` в Chromium, даже когда leaf selectors не совпали.
Изолированный CDP-сценарий на Chrome 158: исходный native-nesting asset при
совпадении `.Preset` превысил timeout 12 002,94 мс, без parent class — 62,50 мс.
Синтетические 1 000 и 2 000 nested children дали 938,20 и 3 904,68 мс;
5 000 flat rules — 3,78 мс. Чтение CSS text и computed styles оставалось быстрым.
Blink строит metadata для nested/ghost rules до фильтрации пустых declarations;
повторный поиск source data проходит stylesheet. Это подтверждает дорогой путь
инспекции, но не доказывает deadlock или единственную горячую native-функцию.

Коррекция: для такого представления проверять matched-styles отдельно на
совпавшем parent с внешним watchdog; timeout записывать как нижнюю границу.
Размер CSS и computed-style equivalence не заменяют эту проверку. В текущем
browser contract Chrome/Edge/Firefox 111 и Safari 16.4 lowering nesting остаётся
обязательным. Воспроизведение и raw logs сохранены вне checkout в локальном
пакете `css-inspection-20261201` (`repro.mjs`, `report.md`, `summary.json`).

### Проверенные ошибки новой доставки Preset — 01.12.2026

Повторная DOM-инвентаризация владельца стилей принимала собственный клиентский
style за SSR-ресурс и удерживала его после удаления последнего потребителя.
Коррекция: помечать как SSR только отдельный пришедший streamed node;
существующий собственный node сохраняет счётное время жизни. Проверка
`tests/Preset/unit/PresetStyleOwner.test.ts`: три сценария PASS, включая
последний unmount, remount в одном commit, поздний SSR stream, независимые
scope и отказ при collision. Это unit-проверка lifecycle, не browser SSR PASS.

Независимый review дополнил lifecycle случаем без committed consumer: provider
теперь регистрирует document при mount, поэтому unmount очищает и негидратированные
SSR styles. Повторное подключение ищет только нужную shape и не перечитывает
текст чужих stylesheet. Admitted SVG/data URL экранирует HTML raw-text terminator
`</style` с сохранением CSS slash escape; HTML parser test не создаёт script.
Расширенный набор owner — 6/6 PASS, включая один CSS text read на 20 consumers.

В stylesheet certificate смешанные Windows-разделители ошибочно относили
библиотечные пути к неизвестным. Проверка границ теперь использует
`path.resolve` для root и candidate. Адресный regression
`slash-normalized Windows roots classify same library sources/imports` прошёл;
на фактическом inventory осталось содержательное ограничение RichText,
а не ложный отказ классификации пути.

Next CSS Modules pure mode отвергает global-only selector даже при отдельном
локальном proof rule. Коррекция новой доставки: actual rules в обычном generated
CSS, маленький module импортирует его через `@import` и содержит local proofs.
Изолированный production build установленного Next 16.4.6 подтвердил реальные
разные scoped proof maps и неизменённые global PC/PS selectors. Локальная
fixture и результат — `css-inspection-20261201/next-global-import-proof.json`.

Новый DOM-free `PresetStyles` сначала отсутствовал в каталоге выделенных React
entrypoints: полный suite дал 960/961 PASS. Строка в components добавлена;
адресный повтор component-catalog прошёл. Подпуть/provider учитывается тем же
каталогом, что визуальный компонент; весь успешный набор ради строки не повторялся.

Сохранение копии field typography в каждом из двух stylesheet не сохраняло
порядок относительно публичного RichText preview. Actual mixed Next graph
загрузил PS → RichText → PC: Textarea получила 13px, pure field — 19px при
одинаковых authored props. Canonical mixed baseline давал обоим 13px.
Коррекция schema12: один общий `du.g.css` для семи field typography properties,
с полным исходным tier/band/block order; обе доставки импортируют его первым.
Остальная canonical matrix находится в pure-only `dpu.g.css`. Повтор actual
Next build и Chromium111 capture восстановил 13px у обоих путей и нулевые
расхождения пяти public component/helper pairs. Unit partition oracle отдельно
проверяет исходный порядок, compression-before-filter и общий token consumer.
Наличие двух одинаковых CSS-копий не заменяет единственного cascade owner.

### Проверенный урок provider HMR — 01.12.2026

HMR-сценарий ошибочно ждал повторного запуска insertion effect с прежним
`[owner]`: модуль обновился, но effect-only marker дал timeout. В установленном
Next 16.4.6 App Router dev runtime (React `19.3.0-canary-278794d7-20261002`)
StrictMode повторяет render и сохраняет effect с равными dependencies.
Коррекция harness: временный render-version marker отдельно от lifecycle effects,
с восстановлением исходника по SHA. Actual Next + Chromium 111 подтвердил provider
HMR за 105 мс без navigation, ошибок, изменения проверяемых CSS и числа ресурсов
(11 → 11); consumer HMR также прошёл. Внешний Node/JSDOM probe различает обновление
с прежними dependencies и отдельный эксперимент с изменением dependency epoch;
последний не подменяет обычную HMR-приёмку. Артефакты задачи:
`browser-results/hmr-chromium-render` и `hmr-chromium/refresh-insertion-probe.*`.

<!-- Native style admission lesson, 2026-12-02 -->
При admission полного Preset plan произвольный объект `style` ранее отвергал
подготовленный путь вместе с известными Preset props. Проверка принадлежит
`presetValueKey`: доказуемые plain data styles имеют один zero-slot key, сохраняются
как native inline style и не размножают CSS-программы своими значениями.
Внешний `var()` не считается безопасным по одному имени: он может транзитивно
читать private Preset transport. Такие inputs остаются на обычном planner.
Воспроизведение: `tests/Tools/unit/utilities/preset-native-style.test.ts` проверяет
literal grid, identity, unsafe objects, nativeOnly и stale CSS fences; 6/6 PASS.

### Проверенный урок корня JSX при Preset extraction — 02.12.2026

Возврат из visitor для `JsxOpeningElement` не останавливает обход детей всего
`JsxElement`. После распознавания вложенного DText настоящий DButton ошибочно
получал два корня (`Button`, `DText`) и целиком терял статическую specialization.
Fixture без оформленного дочернего компонента этого не обнаруживала: production
OS вернул 314 Preset inline assignments на Tasks вместо прежних 94.
Исправление принадлежит `wrapperSurface`: распознанный owner захватывает весь
JSX element до обхода содержимого, а независимые соседние корни остаются
недоказанными. Исходный обход consumer JSX по-прежнему извлекает дочерние surfaces.
Воспроизведение: `tests/Tools/unit/utilities/preset-component-alias.test.ts`,
сценарии DButton с условным DText и sibling Pair; связанные три compiler/resolver
suite — 38/38 PASS. Read-only scan реальных OS sources восстановил потерянные
группы DButton 3/2/1/1; итоговый production DOM проверяется после штатной генерации.

Production repeat после штатной surface generation `969834191a91` подтвердил
Tasks 403 roots / 21 assignments и Projects 323 roots / 26 assignments вместо
314/239 на регрессировавшей `10d58cea481d`; ресурсов стало 3/6 вместо 15/15.
Скриншоты просмотрены, overflow и page errors отсутствуют. Остаток статических
field/background/border values не объявлен принятым вместе с исправлением корня.

### Проверенный урок initialFocus Dropdown — 02.12.2026

Переход фокуса opener → собственный positioning host синхронно вызывал blur,
который обнулял pending initialFocus до проверки принадлежности своему popup.
ColorPicker оставался на внешнем host вместо поля внутри semantic dialog.
Исправлен существующий `Dropdown.model`: pending focus очищается после проверки
перехода в собственную panel, без нового focus owner или механизма компонента.
Регрессия DColorPicker и затронутые ContextMenu, Select, Calendar проверены
адресными тестами; подтверждение браузером относится к отдельному сценарию
на итоговой production-сборке.


## Consumed data props during source extraction — 02.12.2026

CMS generation treated `DTable.rows={[]}` as the Grid rows layout property and
rejected its array length. The extractor used a name-based fallback even after
resolving the component and seeing that it consumed rows without forwarding it.
The fallback now applies only when that known component has no consumed binding;
actual forwarding and native primitive props retain their existing paths.
Reproduce with a table that maps rows into children, accepts a separate p prop,
and receives empty rows/columns arrays. Generation must retain p_24 and emit no
rows/columns utilities. The new source regression is in
`tests/Tools/unit/utilities/extract.test.ts`; executable acceptance remains open.


### Корень генерации и граница React imports — 02.12.2026

CMS prepare передавал root из URL с завершающим separator, Next передавал
нормализованный путь. Проверка принадлежности authoredRoot формировала двойной
separator и пропускала grid validation только в prepare; Next обнаружил radius999.
`frontendUtilityOptions` нормализует root один раз через path.resolve. Source
регрессия в module.test.mjs сравнивает варианты root; native Icon detail dimensions
проходят отдельную проверку resolver без ослабления сетки Flex.

Импорт UI barrel из headless draft hook до установки JSDOM загрузил Lexical
ContentEditable при CAN_USE_DOM=false. Controlled editor не получал редактируемое
поле даже после монтажа DOM. Узкий `@delba/frontend/client` экспортирует React
механизмы напрямую без компонентного barrel; consumers используют его для hooks.
Воспроизведение — CMS DRichText/controlledEditor.test.tsx вместе с useFormDraft.

### Верхний Modal во время появления — 02.12.2026

Ранее runtime.active находил последнее уже открытое окно, пока новое верхнее
окно ждало двухкадровый enter. Escape мог закрыть нижнее окно в этот промежуток.
Active owner теперь последнее неснятое и незакрывающееся окно; enter не выдаёт
нижнему окну право обрабатывать события. CMS AiLightbox.test.tsx проверяет
настоящий вложенный DDialog, его Escape и последующий Escape нижнего окна.
Приёмка этих source corrections выполняется после обновления consumer snapshot.


### Next TypeScript config и ESM utilities worker — 02.12.2026

Actual Next dev с next.config.ts транспилировал импортируемый watch-worker.mjs
в CommonJS и отвергал top-level await worker bootstrap ещё до запуска worker.
Один файл совмещал API родительского процесса и исполняемый entry. Bootstrap
перенесён в dedicated watch-runtime.mjs, который загружает только Node Worker;
parent watch API больше не содержит top-level await. Worker по-прежнему создаёт
собственный ESM graph и регистрирует TypeScript sources внутри него. Этот source
fix ожидает финальную проверку с настоящим next.config.ts; исполнение остановлено
по указанию пользователя до завершения исходной структуры пакетов.


### Отсутствующие optional properties и dirty draft — 02.12.2026

CMS раньше сравнивала JSON.stringify и считала {} равным {body: undefined}.
Строгое structural equality после переноса draft lifecycle делало undo пустого
RichText dirty, хотя редактор вернул исходное отсутствующее значение. DraftOptions
теперь принимает undefinedProperties: 'preserve' | 'ignore'; default preserve
сохраняет строгий контракт библиотеки. CMS выбирает ignore для dirty и результата
commit.hasNewChanges. Снимки и acknowledgement reconciliation сохраняют own keys,
а File и прочие opaque objects по-прежнему сравниваются по identity. Обработка
array holes не менялась. Source regressions добавлены к Form/DraftValue и CMS
useFormDraft; существующий controlledEditor проверяет missing-field undo/redo.
Повтор исполнения отложен до финального этапа по указанию пользователя.

### Production generated CSS boundary — PERF-20261202 checkpoint

Confirmed in actual Next webpack output: tools/utilities/preset-css.ts
emitPresetStylesProof imports du.g.css/dpc.g.css through .module.css. Their
selectors become local names such as dpc_g_duR_Bo1tvW-0__IaJdj, while
PresetPrograms/Resolver emit raw duPS/duR classes. The HTTP200 stylesheet and
version proof do not establish that runtime classes match delivered selectors.
Correction: proof modules contain only local capability classes. Preset.ts
imports du.g.css then dpu.g.css directly; generated ComponentStyles bridge
imports du.g.css then the selected dpc.g.css/dpu.g.css directly. Preset.generated.ts
remains CSS-free for model/SSR consumers. Compiler and delivery source regressions
assert those owners and prohibit @import in proofs. After regeneration, build
actual Next and assert computed position/grow/height before visual acceptance;
source regressions alone do not prove bundler localization or runtime acceptance.
Do not hand-edit generated files or compensate with consumer layout overrides.
Evidence: OS docs/lessons/production-generated-styles.md; production QA1440x1000
had scrollWidth2243 and WorkspaceViewport position:static. Retention was proven
separately by same-node Tasks→Projects→Chat→Tasks. This is compiler delivery,
not evidence against the retention owner.

### Popup configuration and Surface suspension — 02.12.2026

Actual stable-data Projects/Tasks composition disproved an SDK read-hook fanout:
owners and DAsync ready children did not rerender on hide/reveal. Function-call
counters instead found two Flex/usePopup renders per closed TaskCard on each
Surface edge. Popup tracked its effective kind after Surface gating; hiding
changed context/menu to undefined and scheduled a redundant render-phase reset,
even when point/open/keyboard were already empty. Fiber performed-work flags
alone overcounted retained subtrees and were not used as render evidence.

Popup now tracks the supplied configured kind separately from effective options.
Only genuine configuration changes or real transient state require a reset.
Effective options still disable all handlers and remove the portal while hidden;
point/open/keyboard are cleared so an old menu cannot reopen. Timer cleanup stays
keyed to the effective kind and runs in layout cleanup, cancelling pending hover
and touch long-press timers during the hiding commit even before a menu opens.
Do not key that cleanup only to the supplied kind: a hidden pending long press
would otherwise write a new point and reopen after reveal.

Verification: from the library root, `node --import tsx --import
./tools/check/unit-runtime.mjs --test --test-concurrency=1` with
`tests/Popup/integration/Surface.test.tsx`,
`tests/Surface/integration/Subscriptions.test.tsx`,
`tests/Preset/integration/TooltipScope.test.tsx`,
`tests/Dropdown/unit/keyboard.test.ts` and
`tests/Dropdown/unit/trigger.test.ts`: 15/15 PASS, zero skipped. Regression checks
35 closed owners, real portal removal/recovery, pending touch cancellation,
hover-to-click changes/removal while hidden, scoped tooltip suspension and menu
keyboard behavior. External actual OS composition with 40 project rows and 35
TaskCards reduced TaskCard Flex calls from 70 to 35 per hide/reveal edge; owners
and ready children stayed unchanged, with zero new HTTP reads. These call counts
do not establish browser paint latency; integrated build/browser QA belongs to OS.

### Hidden text measurements — 03.12.2026 source correction

Source review found two remaining admission gaps: overflow observed ancestor
`hidden` changes but still read `scrollWidth/clientWidth` while the Surface was
hidden; native Textarea autoGrow reset/read/wrote height directly in each layout
effect and input handler. Edit's existing batched queue did not cover Textarea.

Overflow now disconnects its measurement owner on Surface hide and reconnects on
reveal; native hidden ancestors and document visibility also gate geometry reads.
Textarea uses the same document-owned prepare/read/publication queue as Edit,
cancels pending work on hide/disposal, preserves its measured height while hidden,
and remeasures on reveal. Value changes no longer restore the author height in
layout cleanup; disabling autoGrow or disposing its target still restores it.

Reproduce after the coordinated source phase with
`tests/Hooks/integration/useTextOverflow.dom.test.tsx`,
`tests/Textarea/integration/useTextareaEditing.dom.test.tsx` and
`tests/Core/unit/base/layout-read.test.ts`: cover hidden updates, queued-read
cancellation, unchanged-node reveal, all resets before reads, readonly growth,
shrink, zero-height protection, caret continuation and unmount cleanup.
These are regression sources, not an executed PASS; runtime and browser timing
remain deferred until all team changes are complete.
