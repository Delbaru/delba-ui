# Preset CSS: решение и приёмка — 01.12.2026

Статус: **SOURCE ONLY; результат производительности не принят**. Исходная
точка Frontend `2ffe00dfee0f81e5b13ea27abcc2aa848d93303b`; OS только для
чтения `525fa6e18afbf3c92ae97958c30423dd0f75404b`. В OS пакет
`@delba/frontend` установлен из `delba-frontend` (GitHub delba-ui).
Не менять OS/gitlink, Next dev mode или speculative warming в этом пакете.
Обе версии сравнивать с одинаковыми локальными исправлениями OS.

## Диагноз и выбор

Реальный путь: DButton/DText и остальные D-роли → resolvePresetProps →
PresetPlan (слоты) → PresetPrograms (admission/composition) → один
tools/utilities compiler (inventory/manifest/ordered rules) → CSS Module →
CSSOM. Значения и state predicates раньше перемножались на уровне emission:
76 properties × 24 tiers × 3 bands × 2 targets = 10 944 обязательных
fallback rules, плюс 2 на наблюдаемую broadcast pair. По замерам владельца
201 pair, 11 346 fallback rules. Source inventory не является доказательством
отсутствия неизвестного runtime prop. Gzip не отражает стоимость CSSOM.

| Вариант | Итоговая стоимость и ограничения |
| --- | --- |
| Прямой CSS без изменения представления | Убирает Sass для Preset, но не основной вес. |
| Прямой CSS, native nesting по tier, media runs между barriers (выбран) | Общий predicate на tier, те же slot/target/declaration и DOM. Сохраняет specificity и порядок для каждой media. Нет второго registry. Если Next сохраняет nesting, сокращает повтор текста и потенциально работу parser; если flatten — основной выигрыш не доказан. Число leaf style rules сохраняется. |
| Sparse fallback по фактической форме поверхности | Может устранить универсальную матрицу. Но публичный pure resolvePresetProps не владеет вставкой CSS в SSR, потоковый head, HMR и hydration. Нельзя просто вставить поздние правила: порядок shorthand/longhand и compiled/fallback изменится. Нужен один новый владелец ВСЕХ затронутых программ/SSR resources и проверка API, сроков жизни и каскада. Не внедрён. |
| Перенести state/band selection в custom properties, cascade layers или JS | Без совпавшей lane свойство должно отсутствовать, а не выиграть с invalid-at-computed-value. CSS-wide keywords на custom properties не равны keywords на обычном свойстве. Независимый выбор longhand может проигнорировать поздний shorthand. Новые слои меняют specificity относительно других правил. Не внедрён. |

Сначала безопасная факторизация без изменения правил участия в cascade.
Трёхкратный delivered raw CSS — gate, а не обещание; если не проходит,
нужен согласованный отдельный шаг: shape-specific complete plan, один
SSR-compatible resource owner с детерминированным порядком и fencing,
не добавление второго registry рядом с текущим. Для динамического
surface resource требуется либо доказанная прозрачная доставка и для
прямых потребителей resolvePresetProps, либо согласованный переход API.
Пример нынешнего API:

```tsx
const resolved = resolvePresetProps({ bg: runtimeColor, states: { hover: { bg: runtimeHover } } });
return <div className={resolved.className} style={resolved.style} />;
```

Shape-specific ресурс без обязательного изменения этого вызова пока не
доказан. Требовать рендерить дополнительный style resource рядом с div было
бы публичным изменением, не принято. Не сужать browser targets только ради
сохранения nesting без согласования. Не менять `ui.utilities` cascade на
субслои, не доказав внешний порядок.

## Договор выбранного представления

`Preset.generated.module.css` создаётся тем же compiler. Один parent
`.ui_Preset:where(predicate)` на tier (base/explicit — без predicate);
внутри `&:global(.marker)` и field-вариант с `:global(.ui_Field)`.
У parent ровно один selector; `:where` даёт 0 specificity, поэтому
native `&` эквивалентен прежнему compound. Field child остаётся
`> :where([data-ui-preset-field])`. Field token values с var() по-прежнему
вычисляются на корне, до наследования в control. Native/ARIA selectors,
tiers и leaf declaration values не изменены. Это не @scope: proximity
каскада не добавляется. Внутри tier flush на каждой nonempty unconditional
lane; d/m/t переставляются только между такими barriers. Из общего
responsiveMedia и валидируемого возрастающего minWidth следует
непересекаемость; дробные зазоры не закрываются и all-band rules остаются
unconditional. Slot order в каждой реально подходящей media прежний.

В CSS/TS version schema 8 учитываются три host media; IDs программ остались
content-stable (schema 7 для идентичности slots). Version — обычный локальный
непустой CSS Module класс. Старый ignored _preset-generated.scss удаляется
генератором, не импортируется, исключён из implementation digest и restart.
Новый generated CSS также исключён из digest и worker/recovery watch.
Receipt проверяет четыре актуальных файла; responsive входит в input fingerprint.

Никакого изменения публичных props, planner, admission, executor, slot
markers, inline variables, native destinations, skin, Motion или OS. SSR
остаётся pure; source review не подтверждает hydration в фактическом Next.

## Baseline и модель (не строгий A/B)

| Показатель | Предоставленный baseline | Результат / статус |
| --- | --- | --- |
| SCSS пресетов | ~3,90 МБ | SCSS path удалён; actual delivered CSS не измерен |
| Canonical leaf text, модель по точному исходному коду без media, broadcast, programs | 3 023 088 Б | 794 160 Б leaf text + 5 008 Б parents = 799 168 Б (3,78×). До CSS Modules. |
| Preset standalone CSS / gzip | 4,06 МБ / 189 КБ | не измерено; 3× gate ≤ 1/3 baseline raw на том же входе |
| Fallback CSSStyleRule leaves | 10 944 + 402 (на inventory владельца) | та же матрица; 24 nesting parents если сохранены |
| Media wrappers | 5 479 (standalone) | regrouping source; факт после Next неизвестен |
| Generated TS manifest | ~700 КБ | та же схема таблиц; новый version; замер не выполнен |
| Extraction first / warm | 3,5 / 2,1 с | pipeline не изменён; не измерено |
| Emission | 0,10–0,13 с | не измерено |
| Standalone Preset Sass | 3,43 с (другие прогоны 3,4–4,5 с) | этап отсутствует в новом пути; стоимость Next CSS transform неизвестна |
| Общий dev stylesheet raw/gzip | 5,09 МБ / 238 КБ | не измерено |
| Старый production raw/gzip | 3,53 МБ / 179 КБ | иной checkpoint, не A/B |
| DOM Tasks | 681 nodes, 426 preset; 907 program, 337 fallback occurrences (20 unique), ~70 КБ class, 32 КБ style | формат неизменён; local class может иметь другую длину из-за имени module; не измерено |
| Brotli, CSSOM selectors/declarations, reload, память, recalc, inspector | нет сравнимого измерения | открыто |

Модель — сумма ASCII длин строк canonical marker selectors/declarations:
для каждого tier/property/band/target заменён префикс
`.ui_Preset:where(predicate)` на `&`, parent учтён один раз.
Field-specific selector и имена переменных сохранены. Она не включает
префиксы CSS Modules, media, broadcast, static programs, minification или
CSSOM. Не сравнивать её с 4,06 МБ standalone. Не считать уменьшение media
wrappers уменьшением CSSStyleRule. Отключение всего stylesheet в диагностике
улучшало matched styles, изолированное удаление fallback не дало устойчивого
доказательства для инспектора. Нельзя приписывать минутный лаг только fallback.

## Локальная приёмка после разрешения запуска

1. Зафиксировать точный OS WIP, Frontend baseline, lockfile, версии Node,
   pnpm, Next, Sass, browser и bundler mode. Сохранить артефакты и контрольные
   суммы baseline прежде чем обновлять checkout. Не сбрасывать чужие изменения,
   не создавать ветки/worktrees и не изменять OS gitlink. В baseline и candidate
   использовать одинаковые исходники fixture/inventory, настройки, данные,
   viewport и реальные действия. Не сравнивать Webpack baseline с Turbopack
   candidate; убедиться, что dev owner действительно запустил Turbopack, и
   обе версии имеют одинаковую настройку code warming.
2. Из существующего Frontend checkout после штатной подготовки зависимостей
   выполнить `pnpm run typecheck`, `pnpm run test`, затем штатный source gate
   по разрешению владельца. Адресные тесты Tools/utilities/presets, generate,
   watch-worker, Tools/module, Preset, Styles/native-ownership, Text/Input/Button.
   Unit runner готовит starterFrontend; перед OS замерами регенерировать
   проекции через реальный OS module owner (не редактировать generated вручную).
   Использовать OS scripts `pnpm run ui:test:library`, `pnpm run ui:source`,
   `pnpm run build` только после разрешения соответствующих проверок.
3. Поднять тот же OS через delba-launcher (OS package script `pnpm run dev`).
   Проверить actual CSS Module: no parser/purity warning, локальные
   ui_Preset и Version export; global IDs не хешированы, variable names совпадают.
   Один активный Preset stylesheet, нет импорта старого module.scss.
   При stale version prepared/compiled admission не срабатывает, fallback
   доступен; после регенерации compiled возвращается. Изменить известный и
   неизвестный prop и responsive setting, проверить receipt/digest, ровно
   один worker после compiler edit, отсутствие restart после записи/удаления
   generated CSS и успешное recovery после исправления compiler.
4. Browser differential через существующий delba-browser: в локальном
   verification surface обеих версий смонтировать
   `tests/Preset/fixtures/cascade.tsx` → `PresetCascadeFixture` с одинаковым
   runtime-only именем переменной (например, передать его из fixture query
   parameter; не добавлять значение в authored inventory). Временное подключение
   fixture — только локальная приёмка владельца, не изменение OS в этом commit.
   Использовать `capturePresetStyles()` из `cascade-browser.ts` после
   стабилизации layout/fonts, на одинаковом browser zoom и viewport.
   Проверить mobile 767, tablet 768/1023, desktop 1024/1440 и mobile 375
   (для изменённых breakpoints выбрать их границы); при возможности дробный gap.
   Для каждого viewport отдельно сохранить snapshot idle (указатель вне fixture,
   focus снят), mouse hover, mouse down (до release), keyboard Tab focus-visible,
   focus child input, checked toggle. Реальный native event, не имитация
   псевдокласса через state. Все explicit state и ARIA combinations в fixture
   снимаются одновременно; field/root, variable isolation, composition,
   shorthand/longhand, null, unknown values, CSS-wide и invalid-at-computed
   сравниваются по computed CSS. Вызвать `comparePresetStyles(baseline, candidate)`
   для каждой пары; ноль различий, одинаковое множество ID и properties.
   Убедиться, что fixture реально содержит compiled и unknown fallback classes;
   сверить SSR HTML до hydration и DOM после hydration, console hydration
   warnings = 0, inline style и классы сохранены (локальное имя класса может
   отличаться между revisions). Fixture не заменяет проверку реальных
   DButton/DText/DInput и Tasks/Projects: hover/focus/disabled/error, nested
   fields, темы, responsive и runtime styles на одинаковых данных.
5. Снять только реальные delivered CSS assets (dev и production отдельно),
   список URL/файлов, sha256, маппинг Preset module в chunk; не считать
   unrelated stylesheet частью Preset. Для каждого набора файлов:
   `node tests/Preset/fixtures/artifact-bytes.mjs <exact-css-file> ...`
   (gzip level 6, brotli quality 11, суммы по файлам).
   Отдельно передать generated TS и generated CSS; это НЕ delivered CSS.
   Если module изолировать невозможно, указать только измеренный общий
   stylesheet и не выдавать его за Preset-only. Через `captureCssom()`
   снять totalRules, styleRules, leafStyleRules, nestingParents,
   selectors (top-level list members, не :is branches), styleDeclarations
   (CSSOM style.length), mediaRules, otherGroupingRules отдельно. Unreadable
   sheets = неполное измерение. Для Preset-only использовать действительный
   post-module artifact в отдельном document, а не исходный module.css с :global.
   `capturePresetPayload(actualRootClass)` на Tasks считает UTF-8 bytes полных
   class/style attrs и occurrences/unique marker IDs. Сравнить manifest,
   scoped root name length, DOM payload; не переносить объём в JS/DOM.
6. Повторить cold/warm edit/reload по одному зафиксированному сценарию:
   минимум 5 прогонов каждого состояния, median/p95 и разброс. Записать read,
   extraction, emission из того же owner; отдельно Sass и CSS Modules /
   minification из build trace. Снять память всего дерева процессов в
   одинаковых моментах, browser style recalculation duration/count,
   Layout/Paint отдельно, matched styles/Elements/Styles на одном и том же
   DOM node. Фиксировать метод и единицы, не сравнивать разные счётчики.
   Не открывать DevTools в одной серии и оставлять закрытым в другой.

**Gate:** ноль computed-style расхождений, actual Next SSR/hydration и HMR
пройдены, сравнимый delivered Preset raw CSS ≤ baseline / 3, без
сопоставимого роста manifest/DOM/JS, отдельно фактическая стоимость.
Если Next развернул nesting или цифра не достигнута — цель не выполнена.
Сохранить данные и предложить владельцу согласовать shape-specific SSR
architecture; не уменьшать canonical coverage и не добавлять тайный registry.

В этом SOURCE ONLY пакете подготовлены исходники unit и browser regression.
Typecheck, unit, build, browser, HMR, измерения, независимый source-review
владельцем не выполнены. Алгебраическая оценка не заменяет их.
