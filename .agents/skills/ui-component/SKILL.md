---
name: ui-component
description: 'Изменять и ревьюить собственные примитивы, props, SCSS и механизмы Delba Frontend; не для предметной вёрстки потребителя.'
---

# Компоненты Frontend

<<<<<<< HEAD
У default RichText текст без явной роли, включая listitem, использует `body`;
после миграции проверяй его отдельно от абзацев с ролью CMS ([урок](../../../docs/lessons.md)).

Прочитай [архитектуру](../../../docs/architecture.md) и
[структуру компонента](../../../docs/development.md#публичный-компонент).
Уточни публичные props и актуальный DOM по [каталогу](../../../docs/components.md)
и исходникам. Общий workflow и согласование — [AGENTS.md](../../../AGENTS.md).
=======
Общий инженерный стандарт — установленный delba-dx (02–04, 08–10 по
затронутому контракту). Этот профиль — для библиотеки, не второй DX.
>>>>>>> origin/work

- [Архитектура](../../../docs/architecture.md): Element, общие refs/events,
  popup/scopes, [публичные механизмы](../../../docs/architecture.md#публичные-механизмы)
  и [границы импорта](../../../docs/architecture.md#границы-импорта).
- [Каталог](../../../docs/components.md) и фактические types/exports: props,
  DOM, slots, native events/ref и accessible semantics.
- [Публичный компонент](../../../docs/development.md#публичный-компонент):
  actual scaffold/stylesheet/preset checker, inventory и тесты.
- [Конфигурация](../../../docs/configuration.md): тема, токены, responsive, CSS.
- [Приёмка](../ui-verify/SKILL.md): реальные library/consumer gates.

При изменении публичного props пройди его до DOM и обнови каталог/контрактные
тесты. Сохраняй native semantics; Section компонуется через Flex as="section",
не повторяя Element/Motion. При изменении анимации popup и очереди ввода
используй [проверенные уроки](../../../docs/development.md).
При массовом rename используй собственные ключи mapping; type namespaces
проверяй реальным TypeScript checker/emit, не AST parse. Не добавляй пустой
config ради scaffold: проверяй actual inventory владельца.

При внешней браузерной неопределённости — modern-web-guidance из установленного
delba-ui, без профиля потребителя. Предметные DText/DButton и их варианты
определяет сам проект. Не копируй их в библиотечную инструкцию.
