# t27ai agent-loop на .t27: дизайн (2026-11-11)

Референсы изучены: `~/tri-claw-concierge` (Rust) и `~/t27` `specs/t27f/*`.
Каркас на TS (`feat/t27ai-agent-loop`: compilerService, agent handler,
courseProgress) остаётся **glue**: Telegram-слой и spawn компилятора на нём,
вся agent-логика — новые `.t27`-спеки в `~/t27/specs/t27ai/`.

## 1. Поправка к исходному замыслу

- **tri-claw — не agent-loop.** Это Telegram-магазин (teloxide + axum,
  один одноходовый LLM-вызов, planner/executor/critic отсутствуют).
  Оттуда берём только защитные паттерны (§4).
- **«.o-объекты как UI» не существует.** `.o` в t27 — объектный файл билда
  (`t27b build -o x.o`). Визуальный слой t27f — это:
  сцена-опкоды (`specs/t27f/scene.t27`: PRIM_RECT/TEXT/PATH),
  display-list (`specs/t27f/display_list.t27`, ≤128 ops/frame, sha256),
  spec→graph IR (`specs/t27f/spec_graph.t27` + export/derive/view).
  Бот-визуал строим на scene/display-list, а не на «.o».
- **TRI CLAW /mcp не LIVE**: маунт t27-тулов в vibee-render не влит
  (999-multibots-telegraf#4014); фронт-визуал из Railway-lab в бот без
  этого mount не дойдёт.

## 2. Слои

| Слой                                 | Где                                                       | Статус            |
| ------------------------------------ | --------------------------------------------------------- | ----------------- |
| Telegram + spawn t27c/t27b           | TS-каркас (`src/handlers/agent/`, `compilerService.ts`)   | есть, glue        |
| Planner / Executor / Critic / Memory | `~/t27/specs/t27ai/*.t27`                                 | дизайн ниже       |
| База знаний                          | существующие `specs/**/*.t27` + курс; ссылки, не пересказ | частично          |
| Бот-визуал                           | scene/display-list опкоды → SVG/PNG → media в чат         | через lab + #4014 |

## 3. Спеки `specs/t27ai/` (каждая с test/invariant — L4)

1. `plan.t27` — `plan(msg) -> [step]`. Шаг: `{kind: explain|compile|task|verdict, ref}`.
   Инвариант: план ≤ N шагов; любой `compile`-шаг несёт непустой ref.
2. `execute.t27` — чистая функция вердикта компилятора: `(exit, stderr) -> {ok, class, said_ref}`.
   Классы = те же 7, что в `compilerService.ts` DIAGNOSES (диагноз одна таблица, RU-текст рендери��ся из неё же — не два источника правды).
3. `critic.t27` — `(steps, verdicts) -> {retry|answer|ask}`, инвариант: retry ≤ 2.
4. `memory.t27` — прогресс `(user, lesson 1..27) -> status`, инвариант урока 1..27,
   переходы статусов only forward кроме failed→started.
5. `course.t27` — 27 уроков как данные: `lesson(i) -> {title, brief_ref, task_ref, test_ref}`;
   `test_ref` указывает на `test`-блок существующей спеки — проверка решения = прогон этого блока (L4 бесплатно).

Исполнение спек — `t27b test`/`t27c` из существующего `compilerService.ts`
subprocess'ом; TS-каркас парсит вывод и рендерит RU. Никакой параллельной
математики/логики вне `.t27` (запрет ad-hoc скриптов из CLAUDE.md).

## 4. Перенять из tri-claw (защита, не архитектура)

- **Fitness-тест** «каждый вызов платного LLM прикрыт rate-limiter»
  (у них bot/mod.rs:264-300) — повторить тестом по `src/` каркаса.
- **Sanitize prompt-injection** на границе + cap длины + тесты на
  false-positive (ai.rs:84-142) — перед planner'ом.
- **Cheapest-first fallback** моделей с проверенными именами (ai.rs:251-266).
- Не повторять: монолит main.rs (у нас уже модульно), второй in-memory
  «мозг» (state один — Postgres), самописный LLM-клиент без таймаутов.

## 5. Порядок работ

1. Спеки 1–4 с тестами, `t27c gen` + `t27c suite` на worktree-lane в `~/t27`.
2. TS-каркас читает вердикты через вывод `t27b test` (классы ошибок совпадают).
3. Rate-limit + injection-sanitize + fitness-тест в каркасе.
4. Визуал урока (scene/display-list → SVG в чат) — только после mount #4014.
5. Деплой — после Railway login владельца.

**Requests out:** Railway login (владелец, sign-in); mount #4014 — lane CI;
бинарник t27c в образ бота — отдельный PR каркаса.
