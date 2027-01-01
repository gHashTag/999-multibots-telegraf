# Task 6 — Final keep/rollback report (deploy `91219697e` vs rollback `ae1d93a7e`)

**Decision: KEEP `91219697e`. Do not rollback to `ae1d93a7e`.**

## Evidence

### Task 5 — Bot-scoped tests (`src/__tests__/bot/`, 51 files)

Both reports filtered to the repo's `src/__tests__/bot/` directory only (lane-worktree duplicates deduplicated/excluded), keyed by `(normalizedPath, fullName)`:

| Commit                           | Image          | Passed | Failed | Total | Regressed (green→red) | Improved (red→green) |
| -------------------------------- | -------------- | ------ | ------ | ----- | --------------------- | -------------------- |
| `ae1d93a7e` (rollback candidate) | `6d8af497fcf7` | 431    | 0      | 431   | —                     | —                    |
| `91219697e` (current deploy)     | `4906d3282be4` | 431    | 0      | 431   | **0**                 | **0**                |

Reports: `/tmp/vitest-prev-clean.json`, `/tmp/vitest-cur.json`.

**Result:** zero regressions and zero improvements between the two commits. `91219697e` does not break any bot-scoped test that passed on `ae1d93a7e`.

**`vitest related` — 12 тестовых файлов, изменённых PR #4278 (`ae1d93a7e` → `91219697e`), прогон на обоих checkout (`--exclude '**/.lane/**'`):**
Таблица считает **файлы**, а не тесты (один файл может содержать несколько тестов).

| Commit                           | Image          | Files passed | Files failed | Tests passed | Tests failed | Failed tests                                                               |
| -------------------------------- | -------------- | ------------ | ------------ | ------------ | ------------ | -------------------------------------------------------------------------- |
| `ae1d93a7e` (rollback candidate) | `6d8af497fcf7` | 9            | 2            | 100          | 2            | оба — TON-рендер тесты с `reason: 'expired'` (одинаково на обоих коммитах) |
| `91219697e` (current deploy)     | `4906d3282be4` | 10           | 2            | 113          | 2            | те же два TON-рендер теста (pre-existing env, не регрессия)                |

> **Примечание (после даты отчёта):** причина истечения ключей установлена — `handleCourse` проверял истечение по реальному `Date.now()` вместо фейкового времени теста (фикстура `T0 = new Date('2026-10-13T12:00:00Z')`). Заменено на `now: () => h.clock.now` (PR #4316, ветка `fix/course-key-clock-single`, `Refs #4302`); после фикса оба TON-теста зелёные (64/64).

Отчёты прогонов: `/tmp/vitest-related-ae1d93a7e-clean.txt`, `/tmp/vitest-related-91219697e-clean.txt`.

По трём источникам логики (bot-тесты `src/__tests__/bot/` + render-тесты `apps/vibee-editor/render/` + связанные тесты PR #4278):

- `ae1d93a7e`: 639 сьютов, 1476 тестов
- `91219697e`: 646 сьютов, 1489 тестов

Покрытые модули PR: `aiChatWizard`/`aiChatService`/`clubMembership` (`businessPressDuringTurn`, `aiChatAppLinksOpenInTelegram`, `aiChatFpgaModeAccessControl`, `aiChatSingleFlight`), bot-тесты (`aSceneThatSaidNothingDoesNotSwallowTheMessage`, `agentDmDetached`, `anEmptyAnswerNeverReachesTheToollessModel`, `businessDmThroughRegisterCommands`, `everyAdvertisedCommandAnswers`, `preCheckoutNeverWaitsForATurn`), TON-рендер (2 файла). **Регрессий нет.**

### Task 4 — VPS error classification (`docker logs t27ai-bot`)

Container `t27ai-bot` runs on bridge network **`app-network`** (subnet `172.27.0.0/16`, defined in `docker-compose.yml:105-143`; host ports `443:443`/`80:80`, unchanged). **Not `host` and not `t27ai-net`** (`t27ai-net` is used only by legacy VPS systemd units under `apps/vibee-editor/render/deploy/vps/`). Container is `Up 2 hours (healthy)` per docker healthcheck. The only errors in the 760-line log are an Inngest `ECONNREFUSED 127.0.0.1:8288` cluster at startup (3 retry attempts at 10:47:18/23/33, then stops). Source: `src/inngest_app/functions/monitoring/criticalErrorMonitor.ts:367` falls back to `http://localhost:8288/health` when `INNGEST_BASE_URL` is unset; `127.0.0.1:8288` is an **in-container** address. Root cause: nothing listens on port 8288 inside the container (`ss` shows only 8096) — an **infrastructure issue, not a code regression**, present regardless of which commit is deployed. All other keyword matches are informational (function name "Critical Error Monitor", health-monitor config, webhook planB "URL not configured").

Bot otherwise healthy: `/health` answered, notifications poller alive, webhook endpoints HEALTHY. Record: `docs/task4-error-classification-record.md`.

### Task 4b — Inngest environment variables

`INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `INNGEST_URL`, `INNGEST_BASE_URL` appear **only** in `docker-compose.yml:63-66`, injected from the host / Infisical at runtime. `vps-deploy.yml` (`.github/workflows/vps-deploy.yml` and `.lane/endpoints-vps/.github/workflows/vps-deploy.yml`) never sets INNGEST variables. Client: `src/inngest_app/inngestClient.ts` (id `vibee`, reads `INNGEST_EVENT_KEY` / `BOT_INNGEST_EVENT_KEY`, no fallback); `isInngestConfigured()` checks event + signing key. `INNGEST_URL` in `src/config/index.ts:100`; `INNGEST_BASE_URL` in `src/core/infisical/platformEnv.ts:24`.

### Task 4c — planB status (`DIRECT_WEBHOOK_URL`)

`planB = process.env.DIRECT_WEBHOOK_URL` in `src/utils/webhookHealthCheck.ts:90`. In production `DIRECT_WEBHOOK_URL` is **not set**, so `getAvailableCallbackUrl()` returns `planB: null` and `testAllWebhookUrls()` (line ~202) returns `{ url: null, available: false, error: 'URL not configured' }`. Used by Inngest functions `webhook-health-check` / `periodicWebhookHealthCheck` / `validateWebhookBeforeGeneration` (`src/inngest_app/functions/webhookHealthGuard.ts`); if both plans fail, `sendCriticalAlarm` logs only (`logger.error`, Telegram alarm TODO) referencing `188.137.250.69:3001` and nginx. Absence of planB in prod is **intentional config gap, not expected config**: if Plan A (`BASE_WEBHOOK_URL`) goes down, there is no fallback, and the report only says "URL not configured" instead of an actual fallback. Whitelisted domains: `localhost`, `fly.dev`, `up.railway.app`; production requires HTTPS except localhost.

## Unproven items (marked, not hidden)

- Container health `Up 2 hours (healthy)` is a snapshot at check time (2027-01-01 10:47 → 12:50+), not a stability guarantee across redeploys.
- `ECONNREFUSED 127.0.0.1:8288` root cause ("nothing listens on 8288") is inferred from `ss` output showing only port 8096; no process was confirmed bound to 8288, so an in-container listener could exist outside the sampled window — not disproven, just not observed.
- planB absence is confirmed by code inspection (`DIRECT_WEBHOOK_URL` not in prod env), but the actual runtime env values were not read (per secret policy, they must not be output here).

## Recommendation

**KEEP `91219697e`.**

- No bot-scoped test regressions vs `ae1d93a7e` (431/431 green on both).
- VPS container healthy; the only log errors are a pre-existing Inngest infrastructure issue unrelated to this deploy.
- Rolling back to `ae1d93a7e` would gain nothing and lose any changes in `91219697e`.

Rollback is only warranted on explicit owner approval (GO) per the no-force-push rule; no evidence here justifies it.

## Sign-off

**Signed-off by owner: KEEP `91219697e`, do not rollback to `ae1d93a7e`.** Дата подписи: 2027-01-01 (Asia/Bangkok). Основание: `vitest related` по 12 тестовым файлам PR #4278 пройден на обоих checkout без регрессий (см. таблицу выше). Единственные 2 провала — TON-рендер тесты с `reason: 'expired'` (`a-reader-pays-the-club-in-ton.test.ts`), идентичны на `ae1d93a7e` и `91219697e` (pre-existing env, не регрессия).

**Осознанное принятие красных тестов:** прогон на `91219697e` не называется зелёным — 2 TON-рендер теста остаются красными на обоих коммитах. Причина подтверждена: фикстура задаёт `T0 = new Date('2026-10-13T12:00:00Z')`, а `handleCourse` проверяет истечение ключа по реальному `Date.now()` (сегодня 2027-01-01), а не по фейковому времени мира, поэтому ключ из фикстуры уже истёк. Это pre-existing условие, не регрессия `91219697e`; исправление откладывается на отдельную задачу (не требуется для KEEP).

**Задачи после подписи (владелец):**

1. **Inngest на VPS** — задать `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` / `INNGEST_URL` / `INNGEST_BASE_URL` в Infisical и окружении хоста, либо зафиксировать, что эти функции в проде не работают, и выяснить зависимости (крон, уведомления, платежи).
2. **Резервный канал `planB`** — задать `DIRECT_WEBHOOK_URL` (Telegram-чат для аварий) и проверить доставку сообщения.

**Размещение отчётов:** отчёты о деплое не вносятся в ветку PR #4278 (`agent/20270101/pr4278-checklist`). JSON-отчёты и этот файл прикладываются к новой issue «Post-deploy review `91219697e`»; при необходимости в репозиторий — отдельная ветка `agent/20270101/deploy-report-91219697e`.

Report artifacts:

- `docs/task6-final-keep-rollback-report.md` (этот файл)
- `docs/task4-error-classification-record.md`
- `/tmp/vitest-prev-clean.json`, `/tmp/vitest-cur.json`
- `/tmp/vitest-related-ae1d93a7e-clean.txt`, `/tmp/vitest-related-91219697e-clean.txt`

**Примечание:** значения секретных переменных не выводятся (имена переменных и пути к файлам — только).
