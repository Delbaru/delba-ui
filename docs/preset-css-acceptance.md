# Preset CSS: решение и приёмка — 01.12.2026

Исходная поставка: **SOURCE ONLY; результат производительности не принят**. Исходная
точка Frontend `2ffe00dfee0f81e5b13ea27abcc2aa848d93303b`; OS только для
чтения `525fa6e18afbf3c92ae97958c30423dd0f75404b`. В OS пакет
`@delba/frontend` установлен из `delba-frontend` (GitHub delba-ui).
Не менять OS/gitlink, Next dev mode или speculative warming в этом пакете.
Обе версии сравнивать с одинаковыми локальными исправлениями OS.

Этот SOURCE ONLY статус описывает исходную поставку. Результат отдельно
разрешённой локальной runtime-приёмки 01.12.2026 приведён в конце документа:
при default pipeline gate delivered Preset CSS не пройден; отдельный
эксперимент с сохранением nesting прошёл raw gate в современном браузере,
но не принят для выпуска и не меняет действующий browser contract.

## Диагноз и выбор

Реальный путь: DButton/DText и остальные D-роли → resolvePresetProps →
PresetPlan (слоты) → PresetPrograms (admission/composition) → один
tools/utilities compiler (inventory/manifest/ordered rules) → global CSS
через JS-владельца доставки, отдельно локальный CSS Module proof →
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

Global CSS и локальные proof modules создаются тем же compiler. Один versioned
parent `.duPC_version:where(predicate)` или `.duPS_version:where(predicate)`
на tier (base/explicit — без predicate); внутри `&.marker` и field-вариант
с `.ui_Field`. JS-владелец импортирует global CSS напрямую, чтобы Next
не локализовал эти runtime selectors через CSS Module dependency.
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

## Локальная runtime-приёмка 01.12.2026: CSS gate не пройден

Для baseline `2ffe00df` и candidate `32975a9e` на одинаковом OS WIP,
fixture/inventory и production-сценарии сохранены фактические CSS assets.
Сжатие измерено отдельно для каждого файла: gzip level 6 и Brotli quality 11.
Generated CSS/SCSS и manifest в delivered bytes не включены.

| Delivered Preset asset | Raw, Б | gzip6, Б | Brotli11, Б |
| --- | ---: | ---: | ---: |
| Baseline `458ukyhvk4zdm.css` | 3 554 400 | 181 169 | 114 412 |
| Candidate `3w90-aq3l3vam.css` | 3 364 283 | 205 816 | 120 681 |

**Основной gate FAIL:** candidate raw составляет 94,65% baseline вместо
требуемых ≤33,33%; допустимый предел — 1 184 800 Б. Raw снизился на 5,35%,
gzip вырос на 13,61%; это не требуемое трёхкратное сокращение.

Атрибуция выполнена по полному разбору сохранённых assets PostCSS 8.5.31,
а не по имени chunk или размеру generated source. Все selectors baseline
начинаются с фактического `.Y1YQQW_ui_Preset`, кроме единственного его
Version proof. Все selectors candidate принадлежат `.X2xKhG_ui_Preset`,
его Fallback_3 и Version proofs. Присутствуют только слой `ui.utilities` и
responsive media; посторонних selectors, imports, fonts и keyframes нет.
Поэтому оба файла целиком являются delivered Preset CSS. Исходная классификация
inventory «unisolated» требовала source maps; полная проверка selectors
позволила уточнить атрибуцию без извлечения или пересериализации CSS.

В candidate generated source обнаружены 2 703 вложенных style rules,
в production asset — 0: production pipeline развернул nesting. Утверждать,
какой конкретно transformer выполнил разворачивание, по сохранённым данным
нельзя: build logs указывают webpack, manifests содержат Turbopack runtime.
Это ограничение атрибуции не меняет измеренный результат доставки.

Сохранить nesting простым override при текущем browser contract нельзя.
Установленный Next 16.4.6 `getSupportedBrowsers(root, false)` возвращает
Chrome 111, Edge 111, Firefox 111 и Safari 16.4; установленный
caniuse-lite 1.0.30001826 отмечает отсутствие поддержки CSS nesting во всех
этих версиях. Локальные Next docs `useLightningcss.md` описывают
`experimental.lightningCssFeatures.exclude: ['nesting']` как запрет
транспиляции независимо от поддержки targets; loader дополнительно включает
nesting transform по умолчанию. Такой override потребовал бы отдельного
изменения browser contract. Targets и config для обхода gate не менялись.

### Предложение следующего шага; не реализовано

При необходимости и после отдельного согласования исследовать shape-specific complete surface
plan с одним SSR-совместимым владельцем CSS resources. Он должен владеть
полным упорядоченным plan, root/field destinations и specificity,
детерминированным cascade и порядком вставки, streaming SSR/deduplication,
hydration и HMR/version fencing, lifetime и ограничением cardinality.
Фиксированные literals и структура входят в content identity, произвольные
runtime values передаются через изолированные custom properties; runtime
значения нельзя превращать в произвольные CSS rules. Второй registry рядом
с текущим compiler не предлагается.

Открытый обязательный вопрос до реализации: как доставлять новый ресурс,
сохранив публичный pure `resolvePresetProps`, возвращающий только
`className/style`. Прозрачная доставка для прямых потребителей этого API
пока не доказана. Если она невозможна, изменение API должно быть явно
согласовано; дополнительный style resource рядом с каждым div нельзя
вводить как скрытую совместимую правку. Это предложение архитектуры,
а не выполненное исправление или обещание прохождения gate.

## Разрешённый эксперимент: сохранение native nesting, 01.12.2026

После предыдущих замеров владелец отдельно разрешил проверить
`experimental.lightningCssFeatures.exclude: ['nesting']`. Опция прошла через
существующий `withFrontend`; её наличие подтверждено resolved config JSON.
Это контролируемый эксперимент, не изменение принятого browser contract.

| Production delivered Preset | Raw, Б | gzip6, Б | Brotli11, Б |
| --- | ---: | ---: | ---: |
| Baseline | 3 554 400 | 181 169 | 114 412 |
| Candidate, default flatten | 3 364 283 | 205 816 | 120 681 |
| Candidate, nesting сохранён, `19w8owlg8ttuo.css` | 1 076 811 | 173 797 | 84 664 |

**Условный raw gate PASS в современном браузере:** сокращение 3,30×,
ниже лимита 1 184 800 Б. Предыдущий FAIL остаётся верным для default pipeline.
Здесь не подменены bytes generated source или общий stylesheet: значения
относятся к сохранённому production Preset asset. CSSOM всего QA document
содержит 24 nesting parents; число leaf rules существенно не исчезло.

В современном Chrome 158 одинаковая fixture matrix содержит 108 snapshots
для каждого режима. Отдельно dev и production дали по 438 480 сравнений
computed styles/extra без различий с baseline; SSR attributes совпали,
hydration warnings отсутствовали. Результаты записаны в `summary.json`
пакета приёмки. Эти проверки подтверждают конкретную матрицу современного
браузера, не совместимость с прежними минимальными версиями targets.

Native-nesting HMR: пять compiled edits завершились за 7,337 / 4,883 /
4,583 / 4,766 / 4,757 с; nonce сохранился, inline style проверенного
compiled surface остался пустым. Это пять edit-сценариев, не matched-styles
benchmark. Для справки, пять warm production reloads дали median/p95:
baseline 278/340 мс, default candidate 192/238 мс, native nesting 192/232 мс.
Эти reload timings не доказывают ускорение инспектора.

Попытки CDP CSS inspection сначала QA fixture, затем реального Tasks
зависли и не дали валидных timed samples. Точная причина внутри цепочки
CSS.enable / matched styles / получения ответа не изолирована; приписывать
зависание конкретному вызову или nesting пока нельзя. `browser.close`
также завис; проверенные PIDs task-owned Chrome profile были завершены.
Численного результата matched-styles benchmark для native nesting нет.

**Приёмка выпуска остаётся открытой.** Chrome 111, Edge 111, Firefox 111
и Safari 16.4 по-прежнему входят в текущий контракт и не поддерживают nesting.
Экспериментальная Next-опция откатана побайтно к исходной; условный modern-browser PASS
не разрешает оставлять её включённой для этих targets.

Следующий выбор — отдельно согласовать browser contract и завершить
воспроизводимую проверку инспектора, сохранив современный raw PASS как
полезный результат. Предыдущее предложение shape-specific SSR resources
остаётся альтернативой, не реализованным решением и не автоматическим
следующим поручением. Переписывать compiler до этих решений оснований
недостаточно; вопрос прозрачной доставки ресурсов при pure
`resolvePresetProps` остаётся обязательным для такого архитектурного пути.

## Итог локальной сессии и оставшаяся приёмка

Frontend подключён локально на `32975a9e`; исходный OS gitlink не закоммичен
как принятый. Чужой WIP сохранён; пересечения документации объединены.
Временные page/harness/supplemental fixture удалены, UI Kit и Next config
восстановлены. Повторный clean production build с TypeScript прошёл.
Изменён только потребительский test helper геометрии и документация/урок;
публичный JSX/preset API не менялся.

Проверки: Frontend typecheck, 912/912 tests, boundary, architecture и strict
starter theme PASS. OS typecheck и source gate PASS с исходными warnings.
В focused OS suite сохранены 86 успешных проверок; пять файлов с ENOENT
исправлены миграцией `tests/UI/unit/presetGeometry.ts`, повтор затронутых
файлов и MessageSelection — 19/19 PASS без пропусков. Final build повторно
проверил типы после изменения helper.

Controlled dev Tasks/Projects: по 1 260 сравнений текста/стилей/геометрии
без расхождений. Tasks DOM 614→614, class attrs 79 027→58 570 Б,
style attrs 32 633→25 081 Б; Projects DOM 502→502, class attrs
58 156→43 152 Б, style attrs 21 834→18 198 Б. Это полные attributes,
включая явно динамические значения; полное отсутствие статических inline
на всех экранах этим не доказано. Heading probe: 10→6 classes,
typography fallback 0, динамический color сохранён. Все 20 admitted root
aliases проверены в 84 сочетаниях; field aliases в этом manifest отсутствуют.

Последняя production карточка задачи просмотрена визуально; 182 полных
probe objects совпали с baseline как multiset. Порядок tooltip portals
различался, поэтому позиционное сравнение отдельно сохранено с отличиями.
Это не объявлено уменьшением постоянного DOM. В clean default production
пять CSS.getMatchedStylesForNode на реальной кнопке «Новая задача» дали
1 020 / 751 / 746 / 751 / 742 мс. Это контроль после отката, не численный
before/after для зависшего native режима. Инспектор всё ещё дорогой.

Все сравнения размеров выше относятся к одинаковому QA inventory. После
уборки temporary fixture финальный default Preset-containing chunk имеет
3 352 589 raw / 204 989 gzip6 / 121 081 Brotli11 Б; отдельного clean-baseline
для этого inventory нет. Удаление QA не превращает это в новый A/B результат.

Не завершены: парные cold/edit/reload серии исходной версии, сопоставимые
memory и RecalculateStyle/Layout/Paint traces, Selector Stats и точная
локализация зависания CSS-инспекции, delivered JS A/B, field-alias browser
coverage, fractional viewports и runtime минимальных browser targets.
Generated manifest raw 715 403→643 248 Б, gzip6 85 431→99 346 Б;
это source table, не измерение delivered JS и не доказательство отсутствия
переноса стоимости. Полная приёмка остаётся открытой.

Артефакты, hashes, исходники временного harness, patch экспериментального
config, ошибки/повторы и внешний план сохранены в task package
`preset-acceptance-20261201` вне checkout. Локальный preview оставлен
в default production режиме для владельца; deploy не выполнялся.

## Продолжение архитектуры — 01.12.2026, в работе

Владелец подтвердил Chrome/Edge/Firefox 111 и Safari 16.4: обязательное
lowering nesting сохраняется. Отдельно согласовано сохранить pure
`resolvePresetProps()` с универсальным CSS и оптимизировать доставку обычных
компонентов. Fixture, использующая helper, продолжает платить за полный CSS;
её прежний объединённый gate нельзя считать пройденным за счёт разделения.

Причина дорогой инспекции изолирована raw CDP-сценарием без Next/Playwright.
На сохранённом native asset `CSS.getMatchedStylesForNode` при совпавшем
`.Preset` превысил 12 002,94 мс, без него завершился за 62,50 мс.
`CSS.enable`, computed styles и получение CSS text завершались быстро.
Синтетические 1 000/2 000 несовпадающих nested children дали 938,20/3 904,68 мс;
5 000 flat rules — 3,78 мс. Это воспроизведённый дорогой путь nested-rule
metadata/source mapping инспектора Chromium; deadlock не доказан.
Подробности и точный Chromium source revision находятся в локальном
пакете `css-inspection-20261201`; урок внесён в development и ui-performance.

Реализуется общий resolver с двумя способами доставки. В режиме компонентов
известные поверхности остаются статическими, неизвестный остаток вызывает
выдачу полного упорядоченного плана независимой группы свойств. Значения
runtime остаются custom properties и не входят в content identity CSS.
Next-адаптер `PresetStyles` собирает ресурсы в пределах SSR-запроса;
клиентские ресурсы удаляются после последнего потребителя. Начальные SSR
ресурсы сохраняются до удаления scope для ещё не гидратированных границ.

Обнаружен публичный конфликт source order: `richTextClasses.RichText` с
`data-device` и `Textarea.fieldClassName={richTextClasses['role-m-p']}`.
Preview typography имеет ту же specificity, что field Preset. Поэтому семь
field-свойств (`font` и шесть typography longhands) остаются в исходном
stylesheet; остальные свойства доставляются полным независимым планом.
Фильтрация выполняется после whole-tier band compression, чтобы не менять
поведение на дробных промежутках media queries. Полные исходные compiled
rules сохраняются; сокращается универсальная fallback-матрица.

Адресные unit-проверки emitter/partition прошли; lifecycle owner — 4/4,
включая отсутствие committed consumer после SSR. Это не production/SSR
browser PASS. Новые фактические delivered CSS/JS, DOM payload, HMR,
hydration и browser performance ещё не подтверждены. Архитектурный пакет
и его полная приёмка остаются открыты; прежние 912 PASS не перенесены на
изменившийся resolver и React delivery.

### Текущий checkpoint: реальные сборки и OS, приёмка открыта

OS typecheck и production build schema11 прошли. В компонентной fixture по сети
доставлен Preset asset 786 642 Б; вместе с proof rules и начальными SSR styles
Preset charge составил 792 910 Б против 3 381 780 Б у canonical на том же
inventory (4,265×). Исторические 3 554 400 Б — фиксированный budget reference,
не парный baseline нового inventory. Inspector median Chrome158: 37,9 против
580,2 мс. Это не доказательство общего ускорения навигации/style recalculation.
JS delta +131 raw Б относится к двум путям текущей архитектуры с одинаковым
adapter layout; стоимость архитектуры относительно прежнего runtime этим не доказана.

Публичный mixed import выявил отдельный дефект равной specificity:
PS → RichText → PC давал компоненту 13px, helper field — 19px. Canonical mixed
baseline давал обоим 13px. Schema12 использует единственный shared `du.g.css`
для семи field typography properties и transport tokens; `dpu.g.css` содержит
оставшуюся canonical matrix, `dpc.g.css` — оставшиеся component static rules.
Оба JS-владельца доставки импортируют shared owner первым, затем свой global
remainder; proof modules содержат только локальные capability classes. Девять outputs входят в
receipt. Исторический Actual Next build и повтор Chromium111 до текущего
исправления global CSS delivery дали пяти public pairs нулевые расхождения,
RichText обоим 13px/22,75px, как canonical baseline. Этот результат не принимает
новую границу импорта: свежий mixed-import Next repeat остаётся открытым. Проверки
partition сохраняют исходный порядок и выполняют фильтрацию после compression.

Непосредственно в OS schema11 Chromium111 проверены login на 1440/900/390 px
и загруженные Tasks, Projects, карточка проекта на синтетической local QA DB.
Login: 20 Preset roots, ноль Preset inline vars и runtime resources.
На остальных экранах обнаружен **непринятый статический остаток** после instance
overrides: минимум 177/194 assignments Tasks, 113/129 Projects, 107/114 Project
являются известными literal preset values. Большинство принадлежит DButton,
также DRegistry row и mention field. Этот факт блокирует gate статических
поверхностей; компактный CSS сам по себе его не закрывает.

Адресные OS unit-тесты выявили, что standalone test roots ещё не подключены
к публичному PresetStyles при включённой surface-конфигурации. Test host и
реальная resource geometry адаптируются отдельно, без canonical подмены.
Новая схема требует повторов затронутых actual CSS/runtime checks; HMR,
полная minimum-engine матрица и сопоставимая стоимость разработки ещё открыты.

### Повтор OS после исправления составных экспортов

Generic extractor теперь разрешает module-level const aliases, re-exports и
callable `Object.assign` exports с доказуемыми статическими members. Это устраняет
пропуск конечных поверхностей DButton без расширения fallback-матрицы. Адресные
регрессии: 46/46 PASS. Новый OS production build и типы библиотеки прошли;
projection version — `3e78475e7bb9`.

В повторе Chromium111 на тех же Tasks/Projects Preset roots (403/323) число
inline assignments снизилось с 194 до 94 и со 129 до 99. Скриншоты просмотрены,
горизонтального переполнения нет. Остаток включает статические значения DButton,
Registry и field; **gate статических поверхностей остаётся открыт**. Следующая
локализованная причина — потеря неоформительских wrapper controls до specialization
и отсутствие specialization корня с preset spread; исправления ещё не приняты.

Actual Next HMR provider и consumer в Chromium111 прошёл: без навигации, ошибок
и изменения style invariants, resources 11→11. Исходники восстановлены по SHA.
Предыдущий provider timeout сохраняется как отказ harness: insertion effect с
неизменившимися dependencies не обязан повторяться в StrictMode Fast Refresh.
Исправленный сценарий наблюдает render-version независимо от effect rerun.
Установленный Next app-client использует React
`19.3.0-canary-278794d7-20261002`, отличный от host package React19.2.8.

OS standalone test host подключён к публичному PresetStyles и настоящим CSS proofs:
16 адресных тестов в пяти файлах прошли на schema12 до последнего extractor repeat.
Эти результаты не закрывают общий browser/performance gate или полный выпуск WIP.

### Уточнение приёмки 02.12.2026

Wrapper controls и корень с preset spread исправлены общим extractor:
49 адресных регрессий прошли, включая настоящие Assistant multiline и DButton.Icon.
Внешняя surface fixture на Chromium111, Firefox111 и WebKit16.4 прошла 49 сценариев
на каждом движке без ошибок hydration и запросов. Это smoke, а не окончательное
сопоставление canonical/surface или проверка нового production DOM OS.
Уникальный ресурс позднего Suspense подтверждён перед соответствующим HTML.

Безопасный native style теперь допускается как zero-slot atom: одно admission key,
значения остаются в native style и не входят в identity программы. Шесть новых
регрессий и адресные типы прошли. Объекты с private Preset transport, getters,
CSS escapes/comments и внешним var() остаются недопущенными. В частности,
`var(--registry-columns)` пока не имеет доказательства независимости от private
переменных; этот пакет сам по себе не закрывает статический остаток Registry.
Штатная surface-проекция после пакета: `10d58cea481d`; новый сопоставимый inventory
сохранён отдельно от прежних измерений. Новый OS build/DOM repeat ещё обязателен.

В Firefox111 обнаружен и воспроизведён прежний canonical дефект descendant-state
селекторов `:has()` (те же селекторы присутствовали в 32975a9e): native checked/
disabled дочернего элемента не активирует оформление родителя. Native действие
сохранено, явный root state работает. Этот результат не является регрессией
surface, но не позволяет объявить весь browser contract подтверждённым.

### Production OS после исправления JSX owner — 02.12.2026

На `10d58cea481d` обнаружена отдельная регрессия extractor: вложенный DText
ошибочно считался вторым корнем DButton. Unit-fixture без оформленного дочернего
компонента её пропустила. Общий обход исправлен, связанные compiler/resolver
проверки — 38/38 PASS; настоящий sibling pair остаётся недоказанным.

Штатная новая surface-проекция — `969834191a91`, normalized input digest
`e5c4fee6127bc45dfc16a9c8a150c71012a8c2df297fc4f0317abc1662fcb841`.
Production Next 16.4.6 build с обычным lowering nesting прошёл.
Повтор Chromium111 на тех же количествах Preset roots дал:

| Экран | Roots | Inline assignments: 10d58 → 969834 | Runtime resources |
| --- | ---: | ---: | ---: |
| Tasks | 403 | 314 → 21 | 15 → 3 |
| Projects | 323 | 239 → 26 | 15 → 6 |
| Project | 264 | 316 → 20 | 15 → 4 |

Tasks/Projects также улучшены относительно прежней `3e78475e7bb9` (94/99).
Скриншоты трёх экранов просмотрены, overflow и page errors отсутствуют;
три network errors соответствуют преднамеренно заблокированной записи presence.
Preset assets: 880 327 raw / 102 911 gzip6 / 68 094 Brotli11 байт.
При консервативном учёте целого дополнительного asset с proof и чужими UI rules:
998 794 / 115 039 / 77 270 байт; максимальные измеренные runtime styles — 6 448
raw байт. У регрессировавшей версии соответствующий static whole-asset raw
составлял 942 881 байт: восстановление отсутствовавших статических программ
увеличило CSS на 55 913 байт и убрало сотни inline assignments.

**Статический gate остаётся открыт.** Среди остатка подтверждены четыре
background/border значения field, шесть фонов Registry rows на Projects и семь
литеральных defaults одной Button на Project. Полный остаток не объявляется
динамическим: отдельно наблюдаются runtime project colors, процентная ширина и
responsive hide от состояния layout. Финальные matched canonical/surface,
fractional-width и performance gates ведутся отдельно; этот production repeat
их не заменяет. Артефакты задачи: `os-auth-chromium-release-jsx-owner-final`,
`os-production-css-inventory-release-jsx-owner-final.json` и
`component-alias-fix/integration-969834191a91.json`.
