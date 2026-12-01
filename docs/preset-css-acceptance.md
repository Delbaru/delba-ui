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
| Прямой CSS, native nesting по tier, dependency phases и компактные programs (выбран) | Общий predicate на tier, те же canonical slot/target/declaration. Сохраняет specificity и порядок конфликтующих свойств; объединяет независимые свойства и совпадающие selectors. Короткие IDs и компактный manifest. Нет второго registry. Если Next flatten nesting — основной выигрыш не доказан. Число canonical leaf rules сохраняется. |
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

`du.g.module.css` создаётся тем же compiler. Один parent
`.ui_Preset:where(predicate)` на tier (base/explicit — без predicate);
внутри `&:global(.marker)` и field-вариант с `:global(.ui_Field)`.
У parent ровно один selector; `:where` даёт 0 specificity, поэтому
native `&` эквивалентен прежнему compound. Field child остаётся
`> :where([data-ui-preset-field])`. Field token values с var() по-прежнему
вычисляются на корне, до наследования в control. Native/ARIA selectors,
tiers и leaf declaration values не изменены. Это не @scope: proximity
каскада не добавляется. Сначала все complete blocks tier в прежнем порядке,
затем property declarations и fallback. Явный граф PRESET_CASCADE_EDGES
разбивает 76 свойств на три фазы (51/21/4). В каждой фазе свойства не пишут
общий longhand; shorthand и longhand, в том числе border-width → border →
border-top, остаются упорядоченными между фазами для любых bands.
При неклассифицированном свойстве или неверном порядке dependency — отдельная
фаза на каждое свойство (консервативный прежний порядок).
В фазе a/d/m/t: общий responsiveMedia задаёт непересекающиеся media;
дробные зазоры не закрываются, all-band остаётся unconditional.
Одинаковые selectors могут объединяться только при наличии топологического
порядка, сохраняющего последовательность всех деклараций каждого свойства;
при цикле или повторе свойства оставляем исходные правила.
Ни один canonical lane не исключён.

В CSS/TS version schema 10 учитываются три host media, программы и delivery aliases. Program IDs
48 bit, теперь 8 base64url chars вместо 12 hex, с collision check. Классы
duR_/duF_ имеют 12 символов вместо 24; старые классы при recomposition
удаляются, но не восстанавливаются как актуальные программы. Slot key —
base36 lane index + ':' + точное значение; split только первого ':'.
Интернирование raw keys и одинаковых props/state maps сохраняет точные
таблицы admission. Канонические dynamic lane indices прежние; compact marker
`duvR`/`duvF` вместо `ui_pm2_r`/`ui_pm2_f` сокращает каждое имя на 4 ASCII bytes.
CSS Module export `Fallback_3` выбирает фактически загруженную namespace:
новый resolver со старым CSS использует старые маркеры. Несовпадение Version
всегда отключает compiled admission и aliases и расширяет fallback на bands.
При переходе всего кода между схемами обязателен полный restart (старый JS
не знает нового CSS export). Двойной CSS набор для миграции не создаётся.
Version — обычный локальный непустой CSS Module класс. Старые ignored
_preset-generated.scss и Preset.generated.module.css удаляются генератором,
не импортируются, исключены из implementation digest и restart.
Новый generated CSS также исключён из digest и worker/recovery watch.
Receipt проверяет четыре актуальных файла; responsive входит в input fingerprint.
При миграции пути/ID schema нужен полный restart dev owner.

Никакого изменения публичных props, planner, native destinations, skin,
Motion или OS. Admission работает по точным слотам, но получает компактные
ключи и ограниченные остаточные typography vectors для наблюдаемых overrides.
Вместо генерации всех комбинаций masks — одна остаточная программа на роль,
tier и наблюдаемое metric property плюс индивидуальные vectors. При mixed
broadcast/band не продвигаем whole role в generic block. Unknown values
сохраняют fallback. SSR остаётся pure; source review не подтверждает hydration
в фактическом Next.

## Компактная доставка уже выбранной поверхности

После exact slot admission resolver собирает исходные delivery tokens (program
classes и canonical fallback markers). Compiler пробует ограниченный набор
наблюдаемых незавершённых surface shapes, подставляя пробу неизвестного
значения только для получения этого набора токенов. Пробные значения
никогда не эмитятся как CSS. Если в runtime совпадает полный набор и target,
вместо нескольких классов отдаётся один content-addressed alias `duR_/duF_`.
Он добавлен как равноспецифичная альтернатива к каждому существующему
selector, включая field-token rules; не добавляет новых деклараций, tiers,
media или runtime registry. При отсутствии точного совпадения сохраняются
исходные токены. Dynamic vars остаются только у реально некомпилированных
слотов. На повторном resolve alias раскрывается обратно в исходные программы,
а vars декодируются по прежнему lane index. Вторая генерация CSS не нужна:
оценка числа selector occurrences получена из плана emission.

Дополнительные aliases ограничены оценочным бюджетом 16 KiB на CSS+TS;
приоритет — экономия DOM tokens на число наблюдаемых source owners
относительно стоимости. Не считать оценку реальными delivered bytes;
лог `[ui:delivery-inventory]` показывает число aliases и estimated/budget.
Не гарантируется один alias у каждой поверхности: произвольный runtime
набор не обязан быть в source inventory. Полностью статические complete
plans уже получают один program class; scoped CSS Module anchor сохраняется
там, где есть Preset rules, в том числе у составных field/root. Empty root
plan без активных owned tokens не получает anchor. Native/component/user
classes не удаляются ради счётчика.

## Baseline и модель (не строгий A/B)

| Показатель | Предоставленный baseline | Результат / статус |
| --- | --- | --- |
| SCSS пресетов | ~3,90 МБ | SCSS path удалён; actual delivered CSS не измерен |
| Canonical leaf text, модель по точному исходному коду без media, broadcast, programs | 3 023 088 Б | 799 168 Б до marker shortening; −87 552 Б на 10 944 × 2 × 4, итого 711 616 Б (≈4,25×). Без aliases, proof rules, media, broadcast, programs и CSS Modules. |
| Preset standalone CSS / gzip | 4,06 МБ / 189 КБ | не измерено; 3× gate ≤ 1/3 baseline raw на том же входе |
| Fallback CSSStyleRule leaves | 10 944 + 402 (на inventory владельца) | та же матрица; 24 nesting parents если сохранены |
| Media wrappers | 5 479 (standalone) | верхняя граница generated source: 24 × 3 × (1 + 3) = 288; delivered не измерено |
| Generated TS manifest | ~700 КБ | packed keys, interned maps; typography candidates и bounded delivery aliases; итог не измерен |
| Extraction first / warm | 3,5 / 2,1 с | pipeline не изменён; не измерено |
| Emission | 0,10–0,13 с | не измерено |
| Standalone Preset Sass | 3,43 с (другие прогоны 3,4–4,5 с) | этап отсутствует в новом пути; стоимость Next CSS transform неизвестна |
| Общий dev stylesheet raw/gzip | 5,09 МБ / 238 КБ | не измерено |
| Старый production raw/gzip | 3,53 МБ / 179 КБ | иной checkpoint, не A/B |
| DOM Tasks | 681 nodes, 426 preset; 907 program, 337 fallback occurrences (20 unique), ~70 КБ class, 32 КБ style | 24 → 12 chars/program, модель −10 884 Б при тех же 907 occurrences; fallback marker −4 chars в классе и var name; exact aliases дополнительно уменьшают class tokens; фактический DOM не измерен |
| Brotli, CSSOM selectors/declarations, reload, память, recalc, inspector | нет сравнимого измерения | открыто |

Модель — сумма ASCII длин строк canonical marker selectors/declarations:
для каждого tier/property/band/target заменён префикс
`.ui_Preset:where(predicate)` на `&`, parent учтён один раз.
Field-specific selector сохранён; отдельно учтено сокращение marker/var
prefix на 4 байта в каждом из двух употреблений canonical rule. Она не включает
префиксы CSS Modules, media, broadcast, static programs, minification или
CSSOM. Не сравнивать её с 4,06 МБ standalone. Не считать уменьшение media
wrappers уменьшением CSSStyleRule. Отключение всего stylesheet в диагностике
улучшало matched styles, изолированное удаление fallback не дало устойчивого
доказательства для инспектора. Нельзя приписывать минутный лаг только fallback.

## Дополнительный budget и следующий архитектурный предел

На исходном schema все 7 296 band/tier/property lane prefixes занимают
301 776 Б в старом JSON-escaped представлении и 27 852 Б в новом base36
представлении (без значений и кавычек, один prefix на lane). Это модель
формата ключей, не результат реального manifest. Для browser heading
fixture (`variant="p1"`, `fontWeight={600}`, `rows={2}`, runtime-only
color) target: zero typography fallback vars, genuine dynamic color
сохранён; известная роль с одним переопределённым metric не должна
распадаться в пять inline-значений. Static fixture: zero Preset-owned inline
vars, минимум classes. Сравнить реальный заголовок Tasks и project link:
новые кандидаты могут добавить CSS/manifest, а не только уменьшить их.

Для существенно меньшего числа canonical rules остаётся другой
архитектурный шаг: один complete surface plan, построенный из фактических
слотов, и один SSR-compatible владелец stylesheet ресурсов вместо
универсальной матрицы. Static plan даёт один program class; для динамического
plan структура и фиксированные literals входят в content identity, значения
произвольных runtime CSS не входят в identity и идут только через изолированные
custom properties. Нельзя сериализовать произвольный runtime CSS как rule.
До реализации доказать: admission/merge до emission, целый ordered plan с
root/field specificity и внешним cascade, отсутствие absent declarations,
streaming SSR и дедупликацию по content, hydration, CSP, HMR version fencing,
ограничение lifetime/shape cardinality. Не создавать параллельный runtime
registry рядом с compiler и не переносить вес в JS или style attributes.
Для pure resolvePresetProps, который возвращает только className/style,
доставка произвольного нового CSS ресурса пока не доказана. Не менять этот
публичный контракт без согласования. Stretch research budget: 0.25–0.5 MB
delivered Preset raw, один program у большинства static surfaces, ноль
Preset-owned inline vars у полностью известных plans. Это цели исследования,
не прогноз и не принятый результат. Проектные DOM wrappers и прочие CSS
Modules — отдельный scope; не удалять их ради счётчика.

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
   Один активный Preset stylesheet, нет импорта старого module.scss и
   Preset.generated.module.css; выполнить full restart при смене schema/path.
   При stale version prepared/compiled/alias admission не срабатывает, fallback
   доступен; при новом resolver со старым CSS проверить выбор старой namespace
   через отсутствие Fallback_3. При смене кода/schema — full restart; после регенерации compiled возвращается. Изменить известный и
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
   Убедиться, что fixture реально содержит compiled программы и unknown fallback
   vars (marker classes могут быть скрыты exact alias);
   выполнить candidate-only `verifyPresetDeliveryAliases()` из
   `tests/Preset/fixtures/delivery-browser.ts` на смонтированных mixed surfaces
   или реальном экране; zero aliases — недостаточная coverage, не PASS.
   Проверить equivalence alias vs его исходные классы при тех же vars;
   дополнительно сравнить `captureHeadingBudget()` и выполнить
   `assertHeadingBudget()` на candidate; для baseline использовать только
   capture. Проверить реальные computed typography и clamp до/после;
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
   class/style attrs и occurrences/unique marker IDs. Empty root plans могут
   больше не попадать в выборку по anchor; сопоставить также число всех DOM
   nodes и одинаковые фактические элементы. Сравнить manifest,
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
