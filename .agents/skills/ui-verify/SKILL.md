---
name: ui-verify
description: 'Проверять исходники, API и работу Frontend в пределах разрешённой фазы.'
---

# Приёмка Frontend

Применяй shared `delba-verify`. Режим, команды и ручная UI-приёмка описаны в
[разработке](../../../docs/development.md). Команды бери из
[package.json](../../../package.json) и текущих [module actions](../../../tools/module.mjs).

До вывода о готовности пройди [короткую памятку UI](../../../docs/development.md#короткая-памятка-ui)
по всему diff, новым файлам и consumers. Укажи evidence или нарушение по применимым
пунктам во внешнем плане; это source review, не результат исполняемой приёмки.

Сверь изменённый публичный prop с типами, DOM, событиями и разными
потребителями. При миграции сверяй публичные импорты, обязательные файлы
компонента и подключение его stylesheet. Сверь каналы Motion с типом и
фактическим хостом. Проверь расположение тестов и владельца generated проекций.
В SOURCE ONLY фиксируй чтение исходников и отдельно
отложенную исполняемую приёмку. Засчитывай выполненную проверку в её реальном охвате.

При переносе generated outputs проверь непустой публичный registry с
`skipLibCheck:false` и состав входов owning tsconfig: старое игнорируемое
augmentation не должно оставаться в `**/*.ts` и затенять нового владельца.

При изменении source/package ignore policy проверь actual pack inventory:
локальные отчёты исключены, публичные exports, tools и assets сохранены.
Не удаляй сохранённые отчёты ради clean preflight.

Author checker различает именованную карту и единичный typed preset:
число props не равно числу вариантов. У композиции без native JSX и импортов
stylesheet не требуй фиктивный пустой модуль; реальные CSS-владельцы сохраняют
проверку модуля. Регрессии принадлежат Tools/check/d-component-anatomy.

CSS metadata/admission проверяй actual Next build и runtime, а не расширением
unit-loader: Turbopack не принял ICSS `:export`, который понимал тестовый parser.
Version proof использует обычный локальный непустой класс CSS Module.
Generated global selectors импортирует непосредственно JS-владелец доставки;
CSS Module proof не импортирует global CSS, поскольку Next локализует его зависимости.
При проверке доставки сверяй raw runtime classes с actual Next selectors и computed style.

DOM-бюджет compiler принимай на реальных D-ролях и смешанных instance props,
а не только на изолированных примитивах: Text 4/0 не предотвратил Project
19 classes/3 inline. Учитывай весь className корня и повторение dynamic values
по breakpoint; fixture через unit CSS loader не заменяет actual Next DOM.
