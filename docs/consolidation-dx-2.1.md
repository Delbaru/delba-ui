# Frontend: консолидация DX v2.1

Последующее packaging-исправление: два точных ignored report directory исключены
из source/package inventory без удаления сохранённых файлов. Actual npm dry-run
и неизменность оригинальных отчётов проверены; урок и воспроизведение — в
[разработке](development.md). Runtime этой metadata-правкой не менялся.

## Граница 04.12.2026

Локальная консолидация в существующем `work/refactor`, исходный HEAD `5a20e8d`.
Сохраняются DX v2.1, один namespace `frontend`, snake_case visual DSL и
единственные executors. Входы: CMS `789777d`, `d864cc5`, `8f73b9f`, `1ed89ae`;
main calendar fix `68237c8`; сохранённый stash `3894509`. Старые ветки и stash
сохраняются. Изменения потребителей и их pins принадлежат отдельным пакетам.
Публикация, push и deployment не входят в работу.

## Гарантии CMS

| Источник | Результат в DX v2.1 |
| --- | --- |
| `789777d`: draft, guard, action concurrency | Уже сохранены: `frontend.form.draft.*`, `frontend.navigation.guard.*`, `frontend.action.*`. Дополнен `form.clearErrors()` без замены значений и File identity. |
| `789777d`: независимые projections | Все генераторы выводят в `<application>/.delba/frontend`; Next aliases/Sass и Node runtime binding выбирают тот же root. Compiler build/watch использует отдельный worker на root. |
| `789777d`: author graph | `/config` экспортирует `motionEasing` без runtime projection. Unicode range шрифта, публичные package exports в scanner, server index import boundaries сохранены. |
| `d864cc5`: Async | denied/missing/expired/error — terminal failure даже без error payload; status передаётся error renderer. Disabled очищает представление данных и ошибки. |
| `d864cc5`: Modal | `scroll.layout='column'` оформляет существующий inner host; stack/suspension/focus сохраняет владелец Modal. |
| `8f73b9f`: editor | `afterPlugins`, Content document/unstyled/placeholder и общий Content executor для LexicalTextarea. |
| `8f73b9f`: Surface | Видимость отделена от активности: `frontend.surface.use()` возвращает visible и active; hidden зависит от visible, inert/aria-hidden от active. `visible.use()` доступен и в `/surface`. |
| `1ed89ae`: lifecycle/notifications | Content editable field marker; ToastProvider `viewport` использует `max_w`/`z_index`; `/rich-text` экспортирует type LexicalDocument. Очередь и таймеры остаются у Toast owner. |
| `68237c8`: Calendar | Максимальная ширина 100%, гибкие семь колонок, перенос header, InputCalendar по ширине trigger и доступной высоте со своей прокруткой. |

## Сохранённый stash: все 16 файлов

| Пути stash | Классификация |
| --- | --- |
| `.agents/skills/ui-component/SKILL.md`, `docs/architecture.md`, `docs/development.md` | Сохранены и дополнены в исходном DX checkpoint; правила очереди/clip/геометрии остаются актуальны. |
| `src/core/Edit/Edit.types.ts`, `EditSession.ts`, `index.ts`, `useEdit.ts` | Сохранены с типами `frontend.edit.*`: общая очередь Enter/blur/save, snapshots, failed submission restore, scope generation, activity. Textarea layout теперь дополнительно использует общую очередь layout reads и visibility. |
| `src/core/Form/Draft.ts`, `Form.types.ts` | Сохранены partial saved acknowledgement и revision-aware settlement; omitted fields не меняют baseline. |
| `src/core/Collection/useCollectionCheck.ts` | Сохранён accepted-write lock через смену gesture scope; новый DX checkpoint дополнительно удерживает busy IDs до settlement. |
| `src/components/Dropdown/DropdownPanel/DropdownPanel.tsx`, `DropdownPanel.module.scss` | Сохранена естественная высота surface, clip-анимация внутреннего контейнера и retained content. |
| `src/core/Scroll/Scrollbar.module.scss` | Сохранены consumer scrollbar color/track и neutral currentColor defaults. |
| `src/hooks/useAnchoredFloating.ts` | Сохранён cap до первого измерения; новая версия дополнительно пересекает owner bounds и измеряет естественную высоту перед выбором стороны. |
| `src/index.ts` | Flat EditSubmission superseded типом `frontend.edit.Submission`, без второго public alias. |
| `tests/Edit/unit/EditSession.test.ts` | Регрессии очереди и позднего settlement уже присутствуют; принятие проверяется на итоговой версии. |

## Публичные projections

`@delba/frontend/module` экспортирует `frontendGeneratedDirectory(root)`,
`frontendGeneratedAliases(root)`, `frontendTypeScriptPaths(root)` и
`registerFrontendRuntime(root)`. Root абсолютный. TypeScript host добавляет
paths; Next host использует штатный `withFrontend`. Node host после TS loader
и до импорта runtime регистрирует root; смена root в одном module graph
запрещена, несколько приложений используют workers/processes. `/generated-types`
содержит только переносимые type imports и не подключает CSS/React.

## Проверки и остаток

Независимый reviewer проверил фактический diff и сохраняемые CMS/stash/main
гарантии. Найденный неверный augmentation target исправлен на существующую
публичную дверь `/navigation`; scoped повтор подтвердил исправление. Новый
strict compiler proof выявил ambient import alias через type-only reexport:
type projections теперь адресуют исходного владельца. Owner typecheck затем
выявил старый ignored generated declaration во входах; причина, коррекция и
воспроизведение сохранены в [разработке](development.md).

Текущий полный `node tools/check/index.mjs --report .verification/consolidation-final.json`:
complete=true, все gates PASS. Библиотека: 1030 passed, 0 failed, 0 skipped.
TypeScript, import boundaries и strict starter theme PASS; архитектура 0 ошибок,
53 предупреждения о длине связных файлов. До финального прогона focused cohort
78 тестов сохранил Edit queue, draft settlement, floating/Modal и
CMS механизмы; два новых expectation/type failures исправлены адресно.
Два strict registry proof проходят с `skipLibCheck:false`, включая исключение
синтаксически неверного старого declaration и включение текущего imported output.

Изолированный public consumer собран реальным Next 16.4.6 Webpack production
build без установки dependencies. `presetDelivery=surface` подтверждён без
fallback. Два application roots и их runtime workers сохраняют независимые
theme/generated outputs. External fixture:
`C:/Users/Delba Main/.delba/tasks/frontend-consolidation-20261204/next-fixture`.
Временный URL приёмки был `http://127.0.0.1:3305/`.

В Chrome просмотрены actual screenshots на 1280 и 390px. Inline Calendar
ограничен 280px, date popup совпадает с полем 240px; 42 дня и перенос header
сохраняются, горизонтального overflow нет. Контролы и даты читаемы. Modal
использует существующий inner host с computed flex/column, editable принимает
настоящий ввод и field marker; закрытие возвращает focus opener. Toast выводит
consumer viewport и читаемую карточку на 390px. Видимая неактивная Surface
сохраняет content при inert=true; переключение активности снимает inert.
Все семь actual CSS assets ответили 200; mobile reload без console errors/warnings
и hydration ошибок. Первый вход содержал один 404 ресурса, который не повторился
после reload; отказов stylesheet не было. Screenshots проверены непосредственно
в ответах Chrome tools; запись вне разрешённых tool workspace roots была отклонена,
поэтому отдельные PNG-файлы не сохранены.

Chrome завершён `finish_session` с подтверждением закрытия PID/endpoint;
Launcher остановил собственный preview и снял временную регистрацию. Исходные
сервисы Фонда не менялись. Browser передан следующему владельцу приёмки.
Логи owner gates остаются в `.verification/consolidation-*.log/json`, build log и
воспроизводимые исходники fixture — во внешнем task directory. Turbopack, реальные
продуктовые данные и performance OS в этой приёмке не проверялись. Исторический
1009 PASS не использовался как свидетельство этого кандидата.
