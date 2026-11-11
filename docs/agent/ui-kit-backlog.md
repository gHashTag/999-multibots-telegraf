# UI-kit backlog для t27ai: сгенерированный визуал, не ручной (2026-11-11)

Модель владельца подтверждена кодом. Визуал НЕ пишется руками — он
генерируется: `.t27` → `t27b`/`t27c` → объект/план → один доверенный
рендерер → визуал. Один и тот же объект представляется разными темами.

Реальный конвейер уже описан законом: `specs/t27f/widget_factory.t27`
(6 стадий: spec → logic → **plan** (ui_plan.t27: allowlist id, без разметки) →
**page** (один trusted renderer, html_out.t27 пишет в буфер wasm) →
data (t27b native) → card (SF_STILL still)). Каталог: `specs/widgets/catalog.t27`
(82 виджета; 54 lesson-виджета УЖЕ нативные, 28 tools с ручным JS).

## UI-kit core

| #     | Репо | Статус | Что это                                           | Слой/блокер       |
| ----- | ---- | ------ | ------------------------------------------------- | ----------------- |
| 13426 | t27  | OPEN   | **Epic: T27OS UI Kit Rebuild V1**                 | ядро кита         |
| 13432 | t27  | CLOSED | SIEVE DESIGN LAW: 9 HIG-фильтров × 17 компонентов | закон кита, готов |
| 13427 | t27  | CLOSED | kit_text, kit_container (M0 gap)                  | примитивы, готово |
| 13401 | t27  | OPEN   | panel-компоненты ui_kit + storybook stories       | примитивы         |
| 13476 | t27  | OPEN   | Widget inventory: 16 типов → уроки                | ядро/контент      |
| 13475 | t27  | OPEN   | Course map: 27 уроков (idea+widget+result)        | контент           |

## Generated UI (.o/объект → визуал)

| #     | Репо | Статус | Что это                                                                                      | Блокер                              |
| ----- | ---- | ------ | -------------------------------------------------------------------------------------------- | ----------------------------------- |
| 13251 | t27  | OPEN   | **Epic graph-first UI engine**: object graph → meaning, layout, theme, mood, render, diff    | главный epic генерации              |
| 13214 | t27  | CLOSED | **visual factory 0.3.0**: типизированный UI object graph → детерминированный render artifact | контракт готов (13215-13220 CLOSED) |
| 13282 | t27  | CLOSED | vct_apply — generic token mapping для любого VfGraph                                         | темы, готово                        |
| 13280 | t27  | OPEN   | text wrap для VF_TEXT в vc_render_s                                                          | gap рендерера                       |
| 10937 | t27  | OPEN   | **Epic widget factory**: retiring 22 833 hand-written lines в .t27                           | фабрика                             |

## t27f pipeline (target-рендереры)

| #            | Репо    | Статус | Что это                                        |
| ------------ | ------- | ------ | ---------------------------------------------- |
| 13296        | t27     | OPEN   | vf_render_web — browser (WASM canvas @extern)  |
| 13297        | t27     | OPEN   | vf_render_fpga — AX7203 framebuffer            |
| 13298        | t27     | OPEN   | vf_render_native — T27OS glass window          |
| 13299        | t27     | OPEN   | 27-petal menu через один display list          |
| 12354        | t27     | OPEN   | vcd_wrapped segfault x86_64 (layout OOB) — bug |
| trinity#1717 | trinity | OPEN   | /t27f/live/ surface, loader ≤40 строк          |

## Course UI

| #              | Репо    | Статус | Что это                                                            | Блокер             |
| -------------- | ------- | ------ | ------------------------------------------------------------------ | ------------------ |
| 1677           | trinity | OPEN   | MEGA-EPIC Topic-to-Value Engine: 27 уроков, 3 линзы                | эпик курса         |
| 1675           | trinity | OPEN   | P0 audit: существующие quest/course/provider/T27O                  | сначала аудит      |
| 1807→wasm-view | trinity | —      | course 12 vc-\* виджеты как pure t27                               | смотри 1707        |
| 1707           | trinity | MERGED | native pages из .t27 заменяют tool.js (jtag-verdict, race-the-bee) | паттерн готов      |
| 1703           | trinity | OPEN   | весь курс на одной странице, TRI CLAW в футере                     | контент            |
| 1709           | trinity | OPEN   | test:course красный на main (guard на стёртый #1687)               | bug, чинить до MVP |
| 1609/1576      | trinity | CLOSED | виджеты-законы: логика = компилируемая .t27 спека                  | паттерн готов      |

## Bot surfaces (наш lane)

| Что                                                                      | Статус       | Блокер                              |
| ------------------------------------------------------------------------ | ------------ | ----------------------------------- |
| Telegram-карточки из spec-виджетов (stat_card.t27 и др. → still → media) | не начато    | mount TRI CLAW #4014; Railway login |
| mini-app «курс не открывается»                                           | down         | Railway project 999 404             |
| course progress (user_course_progress)                                   | каркас готов | миграция в Neon при деплое          |
| визуал урока в чате (display-list → PNG)                                 | не начато    | тот же mount                        |

## Gaps / что строить уже сейчас

1. **MVP-путь без блокеров**: `.t27` спека урока → `t27c gen` + spec test
   (проверка решения ученика) → вердикт текстом в боте. Визуал-этап ждать
   mount #4014 не должен.
2. **Карточка урока как SF_STILL still** — тот же путь, что blog #13248:
   spec → t27b still → картинка в чат. Это «визуал из объекта», без ручной
   разметки, рендер один.
3. **ui_plan как единственный source разметки**: наш бот-UI НЕ пишет
   HTML/JS; если понадобится mini-app — страница генерится html_out.t27
   доверенным рендерером, не руками.
4. **Блокеры визуала в боте**: mount #4014 (TRI CLAW /mcp пуст в проде),
   Railway 999 404 (весь бот down), #12354 (bug x86 рендера), #13280
   (text wrap).

Sources: issues gHashTag/t27, gHashTag/trinity (fetch 2026-11-11);
specs/t27f/widget_factory.t27, specs/widgets/catalog.t27, html_out.t27,
docs/promotion/widget-inventory.md.
