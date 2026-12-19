# Инвентарь публичных адресов: бот ↔ Mini App ↔ рендер

Замер: **2026-12-19, 12:30–12:45 +07**. Источник правды для сверки:
`specs/endpoints.t27` (247 строк). Значения секретов нигде не печатаются —
только имена переменных.

Все коды ниже — живой `curl -m 10..12`. 000 = соединение не устанавливается.

## 1. Что спека объявляет единым источником

```
PUBLIC_BASE_URL                      (единственная точка входа)
MINI_APP_URL      = ${PUBLIC_BASE_URL}
RENDER_BASE_URL   = ${PUBLIC_BASE_URL}/api
BASE_WEBHOOK_URL  = ${PUBLIC_BASE_URL}/webhook
```

Продакшен-домен спеки: `https://app.t27.ai`. Новый VPS-шаблон в тексте спеки:
`https://<ip>.sslip.io`.

## 2. Соответствие спеки и кода: единый источник не реализован

| Переменная спеки            | Упоминаний в `src/` | Как получено в коде                                                                                                                                        | Вывод                                                                    |
| --------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `PUBLIC_BASE_URL`           | **0**               | не определена нигде                                                                                                                                        | спека не исполнена                                                       |
| `MINI_APP_URL`              | 22                  | `src/navigation/config/miniApp.config.ts:15` ← `VIBEE_EDITOR_URL`, дефолт `'https://app.t27.ai'`                                                           | хардкод-дефолт хоста в коде — прямое нарушение «no default host in code» |
| `BASE_WEBHOOK_URL`          | 77                  | нет константы определения; правится в рантайме `src/index.ts:1092`, `:1180` (cloudflared-туннель)                                                          | имя переменной спеки в коде не используется                              |
| `RENDER_BASE_URL`           | 3                   | `src/services/renderServer/baseUrl.ts:74` ← `RENDER_SERVER_URL` → `VIBEE_RENDER_URL` → `RAILWAY_SERVICE_VIBEE_RENDER_URL` → фолбэк `RENDER_RAILWAY_DOMAIN` | цепочка не выводится из `PUBLIC_BASE_URL`                                |
| `WEB_APP_URL`, `WEBAPP_URL` | 0                   | —                                                                                                                                                          | в спеке не объявлены                                                     |

**Хранитель спеки отсутствует.** `scripts/check-endpoints.mjs` в репозитории
**нет**; в `lefthook.yml` (20 КБ) нет ни одной ссылки на `check-endpoints` или
`endpoints`. Запрет доменов из спеки никем не проверяется — ни на pre-commit,
ни в CI.

**Ни в одном env-файле нет `PUBLIC_BASE_URL`, `MINI_APP_URL`,
`RENDER_BASE_URL`, `BASE_WEBHOOK_URL`.** `.env.example` не объявляет ни одной
URL-переменной.

## 3. Живые адреса: что отвечает сегодня

| Адрес                                                             | Код            | Кто отвечает                                         | Значение                                                                                                                                                                              |
| ----------------------------------------------------------------- | -------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `https://app.t27.ai/health`                                       | **200**        | рендер (vibee-render за nginx)                       | `{"status":"ok","bundleReady":true,"compositions":"3658b5ac6aa6+9","ownerVoiceLoaded":true,...}`                                                                                      |
| `https://app.t27.ai/api/feed/stats`                               | **200**        | рендер                                               | `{"creators_count":1,"reels_count":1,"total_views":6,...}`                                                                                                                            |
| `https://app.t27.ai/api/star-paid` (POST)                         | **401**        | рендер                                               | `{"error":"internal_only"}` — маршрут жив, требует ключ сервера                                                                                                                       |
| `https://app.t27.ai/api/stars/credit` (POST)                      | **403**        | рендер                                               | «принимает только ключ сервера» — маршрут жив                                                                                                                                         |
| `https://app.t27.ai/api/auth/refresh` (POST)                      | **400**        | рендер                                               | маршрут жив                                                                                                                                                                           |
| `https://app.t27.ai/` (Mini App)                                  | **200**        | SPA-оболочка                                         | живой Mini App                                                                                                                                                                        |
| `https://app.t27.ai/?tgWebAppStartParam=feed`                     | **200**        | SPA-оболочка                                         | старт-параметр принимается                                                                                                                                                            |
| `https://app.t27.ai/webhook`                                      | **200 + HTML** | SPA-fallback nginx                                   | ⚠️ вебхук-обработчика **нет**; Telegram получил бы 200 и HTML, и_update пропал бы молча                                                                                               |
| `https://app.t27.ai/api/health`                                   | 404            | nginx                                                | у рендера health **в корне**, не под `/api` → адрес спеки `RENDER_BASE_URL + /health` не работает                                                                                     |
| `https://app.t27.ai/api/inngest`                                  | 404            | nginx                                                | Inngest не проксирован на этом домене                                                                                                                                                 |
| `https://vibee-render-production.up.railway.app/*`                | **404**        | `server: railway-hikari`, `x-railway-fallback: true` | ⚠️ **приложение Railway удалено**: `/health`, `/api/health`, `/api/feed/stats` — 404 `Application not found`; `POST /api/star-paid`, `POST /api/stars/credit`, `POST /upload` — то же |
| `https://999-multibots-telegraf-production-2008.up.railway.app/*` | 404            | Railway edge                                         | сервис бота не отвечает ни на одном пути                                                                                                                                              |
| `https://999-multibots-telegraf-u14194.vm.elestio.app/health`     | **000**        | —                                                    | хост из `.env` мёртв                                                                                                                                                                  |
| `https://ai-server-new-u14194.vm.elestio.app/health`              | **000**        | —                                                    | `ELESTIO_URL` из `.env` мёртв                                                                                                                                                         |
| `https://999-multibots-telegraf.fly.dev/health`                   | **000**        | —                                                    | Fly-приложение мертво (подтверждено повторно)                                                                                                                                         |
| `https://test-render-farm.ru/health`                              | **000**        | —                                                    | фолбэк-хост из кода мёртв, в ALLOWED_DOMAINS спеки его нет                                                                                                                            |

Итог по площадке: **жив только `app.t27.ai`**. Railway-домены отдают fallback
404, elestio и Fly не отвечают вовсе.

## 4. Деньги звонят в удалённое приложение — главная находка

`src/handlers/paymentHandlers/index.ts`:

- `:58-60` — `new URL('https://vibee-render-production.up.railway.app/api/star-paid')`, `fetch POST`
- `:98-100` — `new URL('https://vibee-render-production.up.railway.app/api/stars/credit')`, `fetch POST`

Замер: оба пути на этом хосте — **404 `{"status":"error","code":404,"message":"Application not found"}`**.
На `app.t27.ai` те же маршруты живые (401 / 403 = требуют ключ сервера).

`src/services/renderServer/baseUrl.ts` (шапка, строки 1–38) описывает ровно этот
класс поломки от 2026-09-23 и выбирает адрес, «который отвечал 200 на /upload в
тот же день» — `RENDER_RAILWAY_DOMAIN` (`:44`). Сегодня он отвечает 404
`Application not found`. Цепочка `renderBaseUrl()` (`:74-84`) при пустых
`RENDER_SERVER_URL` и `VIBEE_RENDER_URL` (а они пустые — их нет ни в одном
env-файле, и в Railway их тоже не задал никто из нас: их имя не `RAILWAY_SERVICE_*`)
даёт:

```
RAILWAY_SERVICE_VIBEE_RENDER_URL пуст   →  return ''   →  вызывающие честно отказываются
```

Если же Railway заполнит свою переменную значением auth-хоста, код вернёт
`RENDER_RAILWAY_DOMAIN` — мёртвый хост. Два выхода, оба плохие: молчаливый
отказ записи в кошелёк `user_tokens` или попытка в удалённое приложение.
**Нужен адрес из спеки, а не догадка про Railway.**

`POST /upload` на `app.t27.ai` — **405 nginx** (маршрут не проксирован), на
`app.t27.ai/api/upload` — 404. То есть путь загрузки не покрыт ни одним
спецификационным адресом; его место нужно определить отдельной строкой спеки.

## 5. Вебхук телеграма: имя переменной и путь не совпадают со спекой

| Факт                                                                                             | Место                                                                                                   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Домен берётся из `WEBHOOK_DOMAIN`                                                                | `src/bot.ts:299`                                                                                        |
| Путь вебхука = `/${botInfo.username}`, **не `/webhook`**                                         | `src/bot.ts:334`                                                                                        |
| `secretToken` выводится из токена (защита конца)                                                 | `src/bot.ts:346`                                                                                        |
| Нет `WEBHOOK_DOMAIN` → бот уходит в **polling**                                                  | `src/bot.ts:302-316`                                                                                    |
| Прод-стартег требует `WEBHOOK_DOMAIN` как обязательную                                           | `src/utils/production-startup.ts:141`                                                                   |
| **Хардкод-фолбэк хоста в проде:** `process.env.WEBHOOK_DOMAIN \|\| 'http://test-render-farm.ru'` | `src/utils/production-startup.ts:429`                                                                   |
| Фолбэк-хост мёртв (000) и его нет в ALLOWED_DOMAINS                                              | замер 2026-12-19                                                                                        |
| `WEBHOOK_PATH` по умолчанию `/webhook`                                                           | `src/utils/config.ts:214`, `src/utils/env-validator.ts:22`, `:430`, `src/utils/webhook-setup-cli.ts:33` |
| `getWebhookConfig()` читает `WEBHOOK_DOMAIN`/`WEBHOOK_PATH`, пустой дефолт домена                | `src/utils/config.ts:210-217`                                                                           |
| Живой путь установки вебхука — `bot.launch({webhook})` в `bot.ts`                                | `src/bot.ts:336-357`                                                                                    |
| Мёртвая копия, которая ставит вебхук **с секретом** и никем не импортируется                     | `src/utils/webhook-manager.ts:69-102`                                                                   |
| Третья копия без секрета                                                                         | `src/utils/webhooks.ts:44`                                                                              |

Спека требует `BASE_WEBHOOK_URL = ${PUBLIC_BASE_URL}/webhook`. В проде
`app.t27.ai/webhook` отдаёт HTML SPA-fallback — значит ни один бот сегодня
вебхуком не обслуживается, и живёт они на polling (что и маскирует дыру).

## 6. Запрещённые домены спеки в коде (`*.railway.app`)

`git grep -lE "[a-z0-9-]+\.(up\.)?railway\.app"` — **149 файлов** в git.
Разбивка: `src/` 32 (из них 20 вне `__tests__`), `apps/` 47, остальное в
`.claude/`.

Файлы `src/` вне тестов и их роль (назначение подтверждено чтением контекста):

| Файл:строка                                                                                                                                                                                                                               | Что это                                                                                        | Класс по спеке                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/handlers/paymentHandlers/index.ts:59,99`                                                                                                                                                                                             | исходящий POST, начисление денег                                                               | ⚠️ нарушение, живой вызов в мёртвый хост                           |
| `src/services/renderServer/baseUrl.ts:44`                                                                                                                                                                                                 | `RENDER_RAILWAY_DOMAIN` — фолбэк адреса рендера                                                | ⚠️ нарушение: хардкод адреса в коде                                |
| `src/services/assetLinkGuard.ts:35-36`                                                                                                                                                                                                    | `ASSET_ORIGINS` — разрешающий список источников наших файлов, дефолт из двух railway-хостов    | ⚠️ нарушение дефолта; переопределяется `ASSET_PUBLIC_BASES`        |
| `src/navigation/helpers/appLinks.ts:153-156`                                                                                                                                                                                              | `APP_HOSTS` — список «наследие», чтобы ловить railway-ссылки и переписывать их на `app.t27.ai` | ✅ защитник, не нарушение: railway-хост здесь — цель распознавания |
| `src/commands/sharePhoneCommand.ts:34`                                                                                                                                                                                                    | `const БАЗА = 'https://vibee-render-production.up.railway.app'`                                | ⚠️ нарушение: хардкод в команде                                    |
| `src/inngest_app/mcp-rest-proxy.ts:70`                                                                                                                                                                                                    | `DEFAULT_BASE_URL` прокси                                                                      | ⚠️ нарушение                                                       |
| `src/services/agentStopRemote.ts:16`                                                                                                                                                                                                      | `const BASE = '…vibee-render-production…'`                                                     | ⚠️ нарушение                                                       |
| `src/services/browserApproval.ts`, `clubCash.ts`, `clubMembership.ts`, `crmProactive.ts`, `hiveNote.ts`, `mediaLibrary.ts`, `modelSwitch.ts`, `telegramProposals.ts`, `trafficStart.ts`, `trinityAgent.ts`, `utils/webhookHealthCheck.ts` | вызовы рендера (шаблон тот же, что в платёжном обработчике)                                    | ⚠️ нарушение; адрес рендера надо читать из одной точки             |
| `src/inngest_app/functions/render/renderRiddle.ts:117`, `…/existing/generateModelTrainingFunction.ts:295`                                                                                                                                 | текст в логе                                                                                   | низкий риск                                                        |

## 7. Что в env-файлах (имена и хосты, значения не печатаются)

`.env`, `.env.development`, `.env.production` — **побайтово одинаковы** по набору
URL: локальный запуск с `NODE_ENV=development` едет на продуктовый origin.

- `ORIGIN` объявлен **дважды** (строки 6 и 68) — дубль ключа; хост мёртв (000).
- `ELESTIO_URL` → мёртв (000). `RESULT_URL2` → тот же мёртвый хост + `/payment-success`.
- **Опечатка:** `BFL_WEBHOOK_URL=…elestio.ap/webhooks/webhook-bfl` — домен
  `.ap` вместо `.app` → callback провайдера недостижим.
- `LOCAL_SERVER_URL=https://4438dd6e7bfb.ngrok.app` — ngrok **запрещён** спекой,
  и он есть во всех трёх файлах, включая продуктовый.
- `INNGEST_DEV=1` и `INNGEST_BASE_URL=http://localhost:8288` внутри
  `.env.production`.
- `ACTIVE_BOTS=BOT_TOKEN_TEST_1,BOT_TOKEN_TEST_2` при `NODE_ENV=production`.
- Секреты: `.gitignore:93,209,216` исключают `.env`, `.env.production`,
  `.env.development` → в истории git значений нет, они не выгорели.
- `.env.test` → заглушка Supabase. `.env.local.example` → `api.z.ai` (разрешён).

## 8. Список дыр (что чинить, по убыванию цены)

1. **Деньги в мёртвый хост.** `paymentHandlers/index.ts:59,99` — 404 на
   удалённом приложении Railway. Начисление после оплаты не доходит.
2. **Адрес рендера выводится из Railway-переменной, а не из спеки**
   (`renderServer/baseUrl.ts:44,74-84`) → два плохих исхода, включая тихий
   отказ записи в `user_tokens`.
3. **Единый источник не реализован**: `PUBLIC_BASE_URL` — 0 упоминаний;
   4 выводимые адреса живут как независимые константы (22 + 77 + 3 упоминания).
4. **Хранитель спеки отсутствует**: нет `scripts/check-endpoints.mjs`, нет
   ссылки в `lefthook.yml` → 149 файлов с railway.app никто не ловит.
5. **Хардкод дефолтов хостов в проде**: `production-startup.ts:429`
   (`test-render-farm.ru`, мёртв), `miniApp.config.ts:15` (`app.t27.ai`),
   `assetLinkGuard.ts:35-36`, `renderServer/baseUrl.ts:44`.
6. **Вебхук не совпадает со спекой**: домен из `WEBHOOK_DOMAIN`, путь
   `/<имя_бота>`; на `app.t27.ai/webhook` — SPA-fallback HTML. Прод живёт на
   polling, боты вебхуком не обслуживаются.
7. **Fail-fast нет**: `src/index.ts:1096-1103` при незаполненном
   `BASE_WEBHOOK_URL` в проде только `console.error` и продолжение работы.
8. **Мёртвые хосты в env как рабочие**: elestio ×3, Fly, ngrok; дубль `ORIGIN`;
   опечатка `.ap` в `BFL_WEBHOOK_URL`.
9. **Продуктовый env содержит dev-режим**: `INNGEST_DEV=1`, `localhost:8288`,
   тестовые токены в `ACTIVE_BOTS`; три env-файла идентичны.
10. **`/upload` не покрыт** ни одним спецификационным адресом (405 nginx / 404).
11. **Две мёртвые копии установщика вебхука** (`webhook-manager.ts`,
    `webhooks.ts`) — возобновление одной из них молчаливо снимет секрет защиты.

## 9. Чего я не подтвердил (границы замера)

- Статус сервисов Railway (остановлены/удалены, какой домен привязан сейчас) —
  CLI установлен (5.49.5), но **не залогинен**: `railway whoami/status` →
  `Unauthorized`. Нужен интерактивный `railway login` — это действие владельца.
- Значения переменных окружения **продакшена** не читал (секреты — только
  именами).
- Прокси nginx, стоящий перед `app.t27.ai`, не читал: маршрут `/upload` и
  `/api/inngest` отмечены по коду ответа, не по конфигу.
- Rust-бэкенд (`/Users/playom/good-time-agency/`) в этом отчёте не разобран:
  диапазоны `src/config.rs` и `src/main.rs` (CORS `AllowOrigin`,
  `csp_layer()` `frame-ancestors`/`connect-src`, `setWebhook`, `MenuButton` из
  `web_app_url`) ещё не прочитаны.
- CORS-точки в TS найдены частично: `src/api_server/routes/inngest-status.routes.ts:19`
  (`ALLOWED_ORIGINS_EXACT = {'https://t27.ai'}`); полной карты origin'ов и CSP
  для бэкенда бота нет.

## 10.Gate перед любыми сборками (замерено сегодня)

- `df -h /System/Volumes/Data` → **6.2 GiB свободно (97% занято)** — ниже
  порога владельца 10 GiB. Сборку/typecheck сегодня не запускать.
- `T27OS_CTL=list` → панели 0–14 заняты, **свободного слота нет** → работу по
  правке ставлю в очередь lane, в этой сессии только чтение.
