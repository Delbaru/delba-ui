# @delba/frontend

Единый вход — установленный `delba-workflow`; общий стандарт source/design/review —
`delba-dx`. Используй фактический Toolkit и реальные exports текущего checkout.
Frontend владеет общей механикой UI, props/types, CSS/JS-проекциями и Next
интеграцией. Тема, D-роли и предметные сценарии принадлежат потребителю.

## Контракты владельца

- [Архитектура](docs/architecture.md) — механизмы, boundaries и композиция.
- [Компоненты](docs/components.md) — публичный API; сверять с исходниками/типами.
- [Конфигурация](docs/configuration.md) — theme, RPX, responsive, доставка стилей.
- [Разработка](docs/development.md) — реальные checks, структура, fixtures.
- [Миграция DX v2.1](docs/migration-dx-2.1.md) — исторический target/приёмка,
  не разрешение на текущие изменения.

| Изменение | Owning профиль |
| --- | --- |
| Примитив/props/stylesheet/ядро | [ui-component](.agents/skills/ui-component/SKILL.md) |
| Motion/Collapse/reveal | [ui-motion](.agents/skills/ui-motion/SKILL.md) |
| Render/scroll/performance | [ui-performance](.agents/skills/ui-performance/SKILL.md) |
| Library и consumer gates | [ui-verify](.agents/skills/ui-verify/SKILL.md) |

## Постоянные ограничения

Используй существующую `work` для разработки и `main` для стабильной
версии. Не создавай ветки, клоны, worktrees; один writer на файл, не
перезаписывай чужой WIP. Изменение consumers/pins, публикация и push требуют
соответствующего поручения. Исторический SOURCE ONLY не является вечным
запретом: применяй текущий scope/разрешения и актуальные evidence.

При изменении Next API читай релевантный guide установленного Next
(`node_modules/next/dist/docs/`). Публичные API обновляются вместе с
[каталогом](docs/components.md) и контрактными тестами. Команды — package.json,
tools/check и tools/module.mjs; library gate `pnpm --filter @delba/frontend check`,
consumer gate `delba frontend check` из checkout потребителя. Не путай их
охват. Для consumer D-роли проверяй его проектный контракт, не переносить
предметные правила OS/CMS/сайта в общую библиотеку.
