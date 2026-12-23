---
name: ui-component
description: 'Изменять и ревьюить собственные примитивы, props, SCSS и механизмы Delba Frontend; не для предметной вёрстки потребителя.'
---

# Компоненты Frontend

У default RichText текст без явной роли, включая listitem, использует `body`;
после миграции проверяй его отдельно от абзацев с ролью CMS ([урок](../../../docs/lessons.md)).

Общий инженерный стандарт — установленный delba-dx (02–04, 08–10 по
затронутому контракту). Этот профиль — для библиотеки, не второй DX.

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

Внутренние поверхности Dropdown использует через FlexSurface. Публичный
Flex подключает Popup к той же разметке. Обратная связь Layout с публичным
Registry проходит через import type. При правке сверяй граф value-импортов
по обоим краям. Проверяй путь от серверного корня к новому провайдеру. Если хук с use client больше не единственный вход, поставь границу у владельца контекста и проверь сборку потребителя. Каталог составной двери выводи из callable TSX-владельца.

При внешней браузерной неопределённости — modern-web-guidance из установленного
delba-ui, без профиля потребителя. Предметные DText/DButton и их варианты
определяет сам проект. Не копируй их в библиотечную инструкцию.
