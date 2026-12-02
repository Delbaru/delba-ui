# Визуальный конфиг Frontend

Приложение передаёт один полный `FrontendConfig` из `@delba/frontend/config`.
Toolkit загружает корневой config и выбранное окружение. Frontend получает
свою секцию и явный `root`. Полный [starterFrontend](../tools/visual/starter.ts)
служит самостоятельным примером и fixture библиотеки. Конфиг приложения
содержит собственные значения и не дополняется стартером.

Авторский конфиг импортирует значения `defaultMotion` и `motionEasing` из
`@delba/frontend/config`, navigation declarations — из `@delba/frontend/navigation`.
Runtime-входы `@delba/frontend`, `/theme` и `/motion` читают подготовленные
проекции приложения и не служат источником значений для её генерации.

```ts
import { withFrontend } from '@delba/frontend/next';
import { delbaFrontendConfig } from './configs/delbaFrontend';

export default withFrontend({}, { settings: delbaFrontendConfig });
```

При использовании Toolkit та же ссылка указывается в `delba.config.ts` как
`delbaFrontend: delbaFrontendConfig`. Секция содержит все обязательные поля.

`root` — корень конкретного приложения: у двух приложений одного workspace
разные roots, даже если исходники Frontend и файл авторского конфига общие.
Все проекции и receipt пишутся в `<root>/.delba/frontend/`, без изменений
исходников установленной библиотеки. `withFrontend` связывает виртуальные
`#frontend-generated/*` с этим каталогом для Next и добавляет `.delba` в Sass
loadPaths. `theme.css` — публичный bridge на эту же проекцию.

В `compilerOptions.paths` приложения добавляется `#frontend-generated/*` →
`./.delba/frontend/*`. Node-инструмент до первого runtime-импорта Frontend
сначала регистрирует свой TS loader, затем вызывает
`registerFrontendRuntime(absoluteApplicationRoot)` из `@delba/frontend/module`.
Root-hook устанавливается после loader, чтобы tsconfig библиотеки не подменил
root потребителя. Хук не
загружает конфиг и не генерирует файлы. Отсутствующая проекция — ошибка;
тема другого приложения не служит fallback. Один Node module graph принадлежит
одному root; компиляция другого consumer выполняется в отдельном worker.
`runFrontendNext` устанавливает этот root в собственном дочернем процессе.

`frontendGeneratedDirectory(root)`, `frontendGeneratedAliases(root)` и
`frontendTypeScriptPaths(root)` из `@delba/frontend/module` предоставляют тот же
контракт собственным интеграциям. Generated runtime использует локальные файлы
своего каталога и публичные type-only входы Frontend; каталог можно переносить
вместе с приложением без путей к авторскому checkout. Каталог исключают из Git.

| Поле | Авторские данные |
| --- | --- |
| `responsive` | Три возрастающие полосы mobile/tablet/desktop с `minWidth`, `designWidth` и `scale`. На desktop также `scaleLimit`. |
| `fonts` | Именованные family/fallback/faces, `primary` обязателен. Для системного шрифта faces пуст. У face необязательный непустой `unicodeRange` сохраняет CSS unicode-range для шрифтовых подмножеств. |
| `colors` | primary/secondary со всеми normal/hover/pressed/foreground. surface/text/line/error/warning/success/info и дополнительные роли. |
| `gradients` | Именованные CSS-градиенты. Допустим пустой словарь. |
| `typography` | body/caption/micro/title и дополнительные роли. Каждая содержит fontFamily/fontSize/fontWeight/lineHeight/letterSpacing/textTransform. |
| `geometry` | Именованные dimensions, positions, radii, padding, lines и shadows. `spaces` — необязательный словарь семантических отступов. |
| `motion` | Полный timing/defaults/carousel/easing/visibility/inView/scroll/distance. |
| `variables` | Дополнительные CSS-переменные. Строка, RPX-число или строгая адаптивная тройка. |
| `scrollbar` | Все width/color/trackColor/inset/gutter/autoHide/hideDelay/showDuration/fadeDuration. |
| `images`, `messages` | Необязательные политики изображений и текстов UI. |
| `navigation` | Декларации workspace navigation. Уникальные id, начальные скалярные значения, URL whitelist и validation metadata. Экземпляр создаёт host, а не config. |
| `presetDelivery` | Необязательный выбор `canonical` (по умолчанию) или `surface` для доставки оформления компонентов; условия ниже. |

`presetDelivery: 'surface'` включает доставку CSS конкретных итоговых планов
компонентов вместо универсальной fallback-матрицы. Для Next приложение один раз
оборачивает содержимое корневого layout в публичный адаптер:

```tsx
import { PresetStyles } from '@delba/frontend/next-styles';

// Внутри body:
<PresetStyles>{children}</PresetStyles>
```

Адаптер собирает CSS в пределах SSR-запроса, вставляет его через Next
`useServerInsertedHTML` и управляет временем жизни клиентских ресурсов.
Необязательный `nonce` передаётся стилям. Ресурсы не добавляют layout-элементов;
произвольные runtime-значения остаются в существующих CSS-переменных.
Статически подтверждённые поверхности используют CSS сборки.

Генератор проверяет замкнутый inventory стилей приложения и библиотеки.
Неподтверждённое взаимодействие с авторскими cascade layers или динамически
подключаемыми stylesheet оставляет `canonical`; выбранный режим записывается
в generated bridge. Изменение этой настройки требует перезапуска dev server.
Новый динамический CSS вне inventory требует повторной проверки этого договора.
Публичный pure `resolvePresetProps()` сохраняет прежний вызов и отдельный полный
CSS: приложение, реально импортирующее helper, продолжает доставлять его матрицу.
Размеры пути компонентов и pure helper измеряются отдельно.

Декларации для Node-конфига импортируют `ui` из `@delba/frontend/navigation`.
Это чистый вход без React, CSS и I/O, с теми же `ui.navigation.define` и
`ui.navigation.field`, что у React-входа. Декларация не создаёт store.

```ts
import { ui } from '@delba/frontend/navigation';

export const broadcasts = ui.navigation.define<{
    broadcastId: string | null;
    tab: 'live' | 'history';
    settingsOpen: boolean;
}>({
    id: 'broadcasts',
    initial: { broadcastId: null, tab: 'live', settingsOpen: false },
    url: ['broadcastId', 'tab'],
    fields: { tab: ui.navigation.field.enum(['live', 'history']) },
});

// В единственном FrontendConfig:
// navigation: [broadcasts]
```

Обычная `prepareFrontendSources` выводит типизированный registry из этих
деклараций в `src/core/Navigation/Registry.generated.d.ts` библиотеки. Переключение
на standalone config без navigation очищает прежний registry. Полный config и
серверные настройки не импортируются в эту browser-safe проекцию. Enum alternatives
задаются metadata явно: начальный `'live'` сам не описывает вариант `'history'`.
Регистрация не даёт прав на объекты; предметную политику и ACL сохраняет продукт.

Этот стык реализуется в source-пакете E1 от 29.11.2026. Генерация, compile и
IntelliSense подлежат общей финальной проверке; source-review не означает PASS.

Начальная ширина mobile равна 0. `scale: 'fixed'` даёт 1 RPX = 1 px.
`'fluid'` масштабируется относительно `designWidth` с `scaleLimit` на desktop.
Media, JS breakpoints, CSS RPX и image sizes используют эти настройки.

Адаптивный prop принимает скаляр для всех полос (`gap={8}`, `dir="column"`,
`w="100%"`) или точную тройку `[desktop, mobile, tablet]`. Массивы сторон padding
остаются явно вложенными в responsive-тройку: array-valued shorthand не считается
скаляром. `null` внутри тройки пропускает значение или CSS-декларацию в своей
полосе. Полоса без значения не получает desktop автоматически. Неадаптивный
prop сохраняет собственный тип. Font family указывает на роль `fonts`, CSS
стек публикуется как `--font-family-<role>`. Типографика использует отдельные
`--type-<role>-<field>`, поэтому каждое поле может независимо пропустить полосу.

Шесть полей каждой роли typography в config сохраняют отдельный строгий договор:
только `[desktop, mobile, tablet]`. Публичные props и внутренние вычисленные значения
используют единые `ResponsiveValue` и `resolveResponsive`; короткие массивы и
`undefined` внутри тройки не поддерживаются. Схема typography/config не меняется.

Числовые длины означают RPX без объекта-обёртки. Обычная геометрия кратна 4,
верхнего лимита нет. Font size, letter spacing, толщина border и scrollbar,
точные детали отрисовки и измеренный DOM допускают дробную геометрию.
Вес, время и коэффициенты сохраняют собственные единицы. В `variables`
безразмерные значения передаются строкой, число означает длину.
Обязательны `padding.none = 0`, `radii.none = 0` и `radii.sm`.
Padding допускает число, две или четыре стороны, lines — [толщина, цвет, стиль?].
Авторские словари описывают семантические роли, например `spaces.section = 160`.
Числовые ключи в `spaces` недопустимы. Для CSS Frontend генерирует только
числовые `--s-N`, на которые статически ссылаются исходники приложения,
библиотеки или переданный config. Props используют числовую длину напрямую,
например `w={[4000, null, null]}`.

Дополнительный цвет — CSS-строка, включая `light-dark(...)`, или объект
интерактивных состояний. Имена camelCase переходят в kebab-case, например
`primary.normal` даёт `--primary`. Имена управляемых переменных зарезервированы.

Длительность в типе `MotionTime` задаётся числом секунд или именем из
`motion.timing`. CSS и JS используют эту шкалу. Отдельные механизмы уточняют
доступные настройки в своих типах. Общие значения свечения хранятся в
`motion.defaults.surfaceIdle.duration` и `motion.defaults.surfaceIdle.strength`.
После изменения авторского конфига подготовь актуальные проекции темы и motion.

Плавная прокрутка Flex берёт общие значения из `motion.scroll`. Для отдельной
области можно переопределить `lerp`, `duration`, `offset` и `easing` в
`ui.scroll` с пресетом `smooth`. Если фиксированная длительность отсутствует,
движок рассчитывает её по расстоянию и границам `minDuration`, `maxDuration`
и `durationPerScreen`. Длительность указывается в секундах.

## Генерация и стили

`prepareFrontendSources({ root, settings })` создаёт производные CSS, Sass
и TypeScript для темы, responsive, typography, skin, motion, images, messages,
scrollbar и icons. Это подготовка импортируемых исходников. Одновременные
вызовы с тем же root и identity settings объединяются до завершения.
`prepareFrontend` вызывает эту подготовку и дополнительно генерирует sparse
utilities. `watchFrontend` возвращает `close()`, host пересоздаёт подписку при
смене settings. Native test/typecheck actions явно готовят source-зависимость.

UI entrypoints импортируют основу стилей автоматически. `withFrontend`
подготавливает проекции перед Next dev/build и включает их в native сборку.
Слой `ui.base` берёт палитру body и типографику body и заголовков из
авторского конфига. Reset и поведение нативных элементов подключаются
тем же входом. Геометрия шапки и других частей страницы задаётся их владельцами.
Приложение не добавляет ручной импорт generated CSS и не переписывает layout
для доставки стилей. Для других native hosts есть `styles.scss` и `theme.css`.
Производные файлы игнорируются Git, их создаёт bootstrap.

`@delba/frontend/theme` экспортирует `theme` и типы
`Fill`, `Border`, `TextColor`, `IconColor`, `Radius`, `Size`, `Pad`, `FontName`.
`theme` публикует fills/texts/iconColors/lines/radii/paddingValues,
списки имён, padding/radius/fillClass/borderClass/textClass.

```scss
@use '@delba/frontend/skin-states' as theme;

.title {
  @include theme.typography-role(title);
}

.preview {
  @include theme.typography-device(mobile);
}
```

`typography-role($role)` выпускает свойства под штатными media. Второй аргумент
выбирает одну полосу для preview. `typography-device` применяет переменные
выбранной полосы и fixed RPX. `breakpoint($device)` использует те же границы.

## Node и Next

`@delba/frontend/module` объявляет `delbaFrontend` / `frontend`, `requires: []`
и пустую public ENV projection. Module actions принимают явные root, settings,
env и args. Входы — prepare/build/watch/check/test/format/dev/start.
У Node API есть `runFrontendNext(context, 'dev' | 'build' | 'start')`.

`@delba/frontend/next-env` применяет уже выбранное host окружение через singleton
`@next/env`. `DELBA_PUBLIC_ENV` содержит только явно переданные scalar JSON
значения string/number/boolean/null. Next получает их как строки.
Непроецированные `NEXT_PUBLIC_*` и посторонний `nextConfig.env` отклоняются.
Production bootstrap использует native helper и runtime resolvers приложения.

`vendorEmojiAssets({ root, emojis, directory, manifest })` — явная операция
обслуживания pinned Twemoji SVG, лицензии и хэшей. Каталог и набор принадлежат
приложению. Операция вызывается отдельно от build/check/test.

Точная схема — [tools/config.ts](../tools/config.ts). Runtime-приёмка текущего
пакета описана в [development.md](development.md).
