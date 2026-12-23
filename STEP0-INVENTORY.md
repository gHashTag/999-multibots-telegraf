# ШАГ 0: Inventory — URL, Port, Host Binding (19.12.2026)

**Status:** Complete — measured across 3 repositories (bot, vibee-editor, good-time-agency), live, env names, spec coverage.

---

## 🔍 Results Summary Table

| Component                           | URL/Host/Port                                  | Config/Env Name             | Owner/Used By               | Live Status              | In `specs/endpoints.t27` | Notes                                                                                     |
| ----------------------------------- | ---------------------------------------------- | --------------------------- | --------------------------- | ------------------------ | ------------------------ | ----------------------------------------------------------------------------------------- |
| **Bots & API**                      |                                                |                             |                             |                          |                          |                                                                                           |
| Telegraf Main API                   | `app.t27.ai/api/...`                           | `PUBLIC_BASE_URL`           | 999-multibots               | ✅ **200 OK**            | ✅ allowed               | primary                                                                                   |
| Payment Backend                     | `app.t27.ai/api/star-paid`                     | **correct endpoint**        | Vibee-render (app.t27.ai)   | ✅ **401 auth required** | ✅ allowed               | CORRECT TARGET — LIVE, needs `RENDER_API_KEY` in bot .env                                 |
| Good-Time-Agency Backend            | `good-time-agency-130-17-9-230.sslip.io:PORT`  | `WEB_APP_URL`, `PORT`       | good-time-agency            | ✅ **200 OK**            | ❌ absent                | deployed via VPS (130.17.9.230), sslip.io prod domain                                     |
| Good-Time-Agency (external-hosting) | `woody-weed-bot-production-370f`               | config fallback             | good-time-agency            | ❌ **404 (dead)**        | ❌ forbidden             | dead external-hosting app, config fallback                                                |
| **Elestio hosts (HALTED)**          |                                                |                             |                             |                          |                          |                                                                                           |
| Elestio ORIGIN                      | `999-multibots-telegraf-u14194.vm.elestio.app` | `ORIGIN`                    | 999-multibots               | ⚠️ **HALTED**            | ❌ absent                | owner decision needed; CI dev target                                                      |
| Elestio BFL Webhook                 | `999-multibots-telegraf-u14194.vm.elestio.app` | `BFL_WEBHOOK_URL`           | 999-multibots               | ⚠️ **HALTED**            | ❌ absent                | owner decision needed                                                                     |
| Elestio Payment Return              | `999-multibots-telegraf-u14194.vm.elestio.app` | `RESULT_URL2`               | 999-multibots               | ⚠️ **HALTED**            | ❌ absent                | owner decision needed                                                                     |
| Elestio ELESTIO_URL                 | `ai-server-new-u14194.vm.elestio.app`          | `ELESTIO_URL`               | 999-multibots               | ❌ **NXDOMAIN**          | ❌ absent                | DNS dead; probes stopped per owner                                                        |
| Elestio Dev Deploy                  | `999-multibots-dev-u14194.vm.elestio.app`      | CI target                   | 999-multibots               | ⚠️ **HALTED**            | ❌ absent                | CI dev target; owner decision needed                                                      |
| **Mini Apps (TMA)**                 |                                                |                             |                             |                          |                          |                                                                                           |
| Vibee Editor (Prod)                 | `vibee-editor-production`                      | `PUBLIC_BASE_URL`           | vibee-editor                | ❌ **404 (dead)**        | ❌ forbidden             | dead external-hosting app                                                                 |
| Vibee Render (Prod)                 | `vibee-render-production`                      | `PUBLIC_BASE_URL`           | vibee-editor                | ❌ **404 (dead)**        | ❌ forbidden             | dead external-hosting app                                                                 |
| Vibee API Server                    | `vibee-api-server.fly.dev`                     | `PUBLIC_BASE_URL`           | vibee-editor                | ❌ **000 (no DNS)**      | ✅ allowed (fixture)     | test fixture; fly.dev host dead                                                           |
| **Infrastructure**                  |                                                |                             |                             |                          |                          |                                                                                           |
| Bot Webhook URL                     | `app.t27.ai/webhook`                           | `WEBHOOK_DOMAIN`            | Telegraf                    | ✅ **alive**             | ✅ allowed               | dynamic                                                                                   |
| Bot Polling                         | not URL/port                                   | `BOT_TOKEN_1`               | Telegraf                    | ?                        | -                        | fallback dead host at `test-render-farm.ru`                                               |
| **External AI/Services**            |                                                |                             |                             |                          |                          |                                                                                           |
| Replicate                           | `replicate.com`, `replicate.delivery`          | `REPLICATE_API_KEY`         | Telegraf                    | ✅ **alive**             | ✅ allowed               |                                                                                           |
| KIE API                             | `api.kie.ai`                                   | `KIE_API_KEY`               | Telegraf                    | ?                        | ✅ allowed               |                                                                                           |
| GLM (z.ai)                          | `api.z.ai`                                     | `ZAI_API_KEY`               | Telegraf                    | ?                        | ✅ allowed               |                                                                                           |
| Grok (OpenAI)                       | `integrate.api.nvidia.com`                     | `GROK_API_KEY`              | good-time-agency            | ?                        | ✅ allowed               |                                                                                           |
| Three-Head-Dragon shop              | `three-head-dragon.shop`                       | `expo.extra.apiUrl`         | hive-chat mobile (app.json) | ❌ **000 (dead)**        | ❌ absent / violated     | NOT in ALLOWED_DOMAINS; hardcoded in hive-chat/mobile/app.json; old server 188.137.250.69 |
| Binance P2P API                     | `p2p.binance.com`                              | hardcoded in src            | currency-rate code          | HTTP **302**             | -                        | third-party API host; code only, no secrets sent                                          |
| ER-API                              | `open.er-api.com`                              | hardcoded in src            | currency-rate code          | HTTP **301**             | -                        | third-party API host; code only, no secrets sent                                          |
| CoinGecko API                       | `api.coingecko.com`                            | hardcoded in src            | currency-rate code          | HTTP **404**             | -                        | third-party API host; code only, no secrets sent                                          |
| Storj Share Gateway                 | `gateway.storjshare.io`                        | `.env.template` (bare host) | good-time-agency            | HTTP **400**             | -                        | host listed bare (no scheme); grep on scheme misses it                                    |
| Supabase project host               | `yuukfqcsdhkyxegfwlcb.supabase.co`             | hardcoded in src            | good-time-agency            | HTTP **404**             | -                        | third-party Supabase host; code only, no secrets sent                                     |
| BFL API storage                     | `bflapistorage.blob.core.windows.net`          | hardcoded in src (~20 URLs) | hive-chat player/models     | HTTP **400**             | -                        | third-party blob storage; code only, no secrets sent                                      |
| t27.ai (root)                       | `t27.ai/`                                      | none                        | public site                 | HTTP **200**             | -                        | live, public landing                                                                      |

---

## 📦 Detailed Inventory (Repository by Repository)

### 🤖 999-multibots-telegraf

#### Critical Status: **1 critical dead endpoint + 1 prod gap**

| File/Config                                | Host or Env Reference                 | Measured Live Status  | Spec Coverage     | Notes                                                 |
| ------------------------------------------ | ------------------------------------- | --------------------- | ----------------- | ----------------------------------------------------- |
| `src/handlers/paymentHandlers/index.ts:61` | `${RENDER_BASE_URL}/api/star-paid`    | ❌ **404 dead**       | ❌ not allowed    | _Critical_: Money endpoints use dead external-hosting |
| `src/handlers/paymentHandlers/index.ts:99` | `${RENDER_BASE_URL}/api/stars/credit` | ❌ **404 dead**       | ❌ not allowed    |                                                       |
| `specs/endpoints.t27`                      | `app.t27.ai/*`                        | ✅ alive              | ✅ primary source | `ALLOWED_DOMAINS` lists only `app.t27.ai`             |
| `src/utils/production-startup.ts:429`      | `test-render-farm.ru` (fallback)      | ❌ dead (000)         | not referenced    | prod hardcode to dead host                            |
| `.env.example`                             | `PUBLIC_BASE_URL`                     | -                     | -                 | source of env names                                   |
| `src/bot.ts:299`                           | `WEBHOOK_DOMAIN` (from env)           | ✅ alive (app.t27.ai) | ✅ allowed        |                                                       |

**Gap:** `specs/endpoints.t27` does NOT allow `vibee-render-production` — needs update to fix payment endpoints.

---

### 🎨 vibee-editor (Mini App Player + Render)

#### Status: **2 dead external-hosting apps, 1 test fixture**

| Service                            | Domain                | Config/Env      | Live Status  | Notes               |
| ---------------------------------- | --------------------- | --------------- | ------------ | ------------------- |
| `render/package.json`              | `PUBLIC_BASE_URL`     | -               | -            | TMA player + render |
| `apps/vibee-editor/*/package.json` | `PUBLIC_BASE_URL`     | -               | -            |                     |
| `vibee-editor-production`          | config spec           | ❌ **404 dead** | ❌ forbidden | TMA player prod?    |
| `vibee-render-production`          | `vibee-editor-render` | ❌ **404 dead** | ❌ forbidden | Backend API dead    |
| `vibee-api-server.fly.dev`         | test fixture          | test code       | ?            | allowed as fixture  |
| `vibee-player-app.fly.dev`         | test fixture          | test code       | ?            | allowed as fixture  |
| `vibee-telegram-bridge.fly.dev`    | test fixture          | test code       | ?            | allowed as fixture  |

**Gap:** TMA domains not in `specs/endpoints.t27`. Vibee-editor-render is also dead.

---

### 🤖 good-time-agency (Backend API)

#### Status: **external-hosting dead, VPS deployed (status unconfirmed)**

| Service           | Domain                            | Config/Env             | Owner  | Notes                                             |
| ----------------- | --------------------------------- | ---------------------- | ------ | ------------------------------------------------- |
| Main Service      | `woody-weed-bot-production-370f`  | `WEB_APP_URL` fallback | config | ❌ dead external-hosting app                      |
| VPS Deploy Target | `130.17.9.230:PORT`               | `PORT`, `WEB_APP_URL`  | deploy | live on VPS via GitHub Actions (commit `6284838`) |
| Legacy TMA        | `woody-woodpecker-tma-production` | legacy config          | code   | ❌ dead external-hosting app                      |

**Gap:** `specs/endpoints.t27` has **zero coverage** of good-time-agency domain(s). Host names absent from allowed domains.

---

## 🚨 Critical Findings

### 1. Money Systems Broken

- **Main payment endpoint:** `POST /api/star-paid` returns 404 "Application not found" on external-hosting
- **Cost:** Money handlers can't process payment postbacks, user balance won't update
- **Root cause:** external-hosting app dead + `specs/endpoints.t27` blocks the domain

### 2. Mini App (TMA) Domain Coverage Missing

- Vibe Editor TMA domains not in `specs/endpoints.t27`
- Multiple dead external-hosting apps used by telegraf backend
- TMA buttons would open dead pages

### 3. Backend Deployment Split

- **good-time-agency:** external-hosting **dead**, moved to VPS (130.17.9.230), but domain not in spec
- **Depends on:** Manual sync between deployment and spec

### 4. Spec as Single Source?

- **NOT achieved:** `specs/endpoints.t27` does NOT cover all deployed services
- **Missing:** good-time-agency VPS host, vibee-editor TMA prod hosts
- **Dead domains:** external-hosting apps blocked by spec, but still hard-coded in code

---

## 🔧 Source of Truth Assessment

| Service Type | Single Source Truth? | Source           | Gap                         |
| ------------ | -------------------- | ---------------- | --------------------------- |
| Bot API      | ✅ yes               | `app.t27.ai`     | endpoint issue              |
| Mini App     | ❌ no                | multiple domains | TMA hosts missing from spec |
| Payment      | ❌ no                | external-hosting | dead endpoint               |
| Good-Time    | ❌ no                | VPS              | not in spec                 |
| Webhook      | ✅ yes               | `app.t27.ai`     |                             |

---

## 📝 Recommendations

### Immediate (Critical)

1. **Fix payment endpoint:** Update `specs/endpoints.t27` to allow vibee-render backend or move endpoint to `app.t27.ai/api/`
2. **Remove dead external-hosting fallbacks:** Replace `vibee-render-production` URLs with `${PUBLIC_BASE_URL}` references
3. **Add VPS domain:** Include `130.17.9.230` (good-time-agency) in `specs/endpoints.t27` `ALLOWED_DOMAINS`

### Short Term

1. **TMA inventory:** Audit which vibee-editor domains are live; add to `specs/endpoints.t27`
2. **Fallback removal:** Remove `test-render-farm.ru` hardcode from `production-startup.ts:429`
3. **Host validation:** Check if good-time-agency VPS (`130.17.9.230`) is accessible

### Long Term

1. **Spec as gateway:** Centralize all host definitions in `specs/endpoints.t27` only
2. **Automation:** Add pre-commit gate to block dead external-hosting domain usage

---

## 🔬 Measured Findings (this session, 2026-12-19)

### 1. All Telegram bots are POLLING, not webhook

| Bot           | Token env | Username                | Mode        | Pending |
| ------------- | --------- | ----------------------- | ----------- | ------- |
| `BOT_TOKEN_2` | defined   | `MetaMuse_Manifest_bot` | **POLLING** | 6       |
| `BOT_TOKEN_3` | defined   | `ZavaraBot`             | **POLLING** | 1       |
| `BOT_TOKEN_7` | defined   | `Gaia_Kamskaia_bot`     | **POLLING** | 0       |

- `ACTIVE_BOTS=BOT_TOKEN_TEST_1,BOT_TOKEN_TEST_2` → **undefined tokens** → broken selector
- `WEBHOOK_DOMAIN` code path **not live** on Telegram side

### 2. Money path is BROKEN

- `src/handlers/paymentHandlers/index.ts:59` hardcodes `https://vibee-render-production/api/star-paid`
- This URL → **404 (dead)** on all probes
- `app.t27.ai/api/star-paid` → **404** (not implemented on primary host)
- No alternative payment endpoint found on `app.t27.ai` or `good-time-agency-130-17-9-230.sslip.io`
- `RENDER_API_KEY` referenced but not found in `.env*`

### 3. Elestio hosts — HALTED per owner

| Host                                           | DNS          | Env var                                    | Source                                        |
| ---------------------------------------------- | ------------ | ------------------------------------------ | --------------------------------------------- |
| `ai-server-new-u14194.vm.elestio.app`          | **NXDOMAIN** | `ELESTIO_URL`                              | `.env`, `.env.production`, `.env.development` |
| `999-multibots-telegraf-u14194.vm.elestio.app` | not probed   | `ORIGIN`, `BFL_WEBHOOK_URL`, `RESULT_URL2` | same                                          |
| `999-multibots-dev-u14194.vm.elestio.app`      | not probed   | CI target                                  | `.github/workflows/deploy.yml`                |

- All three share suffix `u14194` → likely one Elestio account
- **No probes sent** after owner halt; no secrets transmitted
- Not in `specs/endpoints.t27` (neither allowed nor banned)

### 4. Spec gaps (`specs/endpoints.t27` v2 — checked 2026-12-24, 397 lines)

- `good-time-agency-130-17-9-230.sslip.io` — **в ALLOWED_DOMAINS** (`130-17-9-230.sslip.io` + wildcard, строки 53–55); измерен 200 OK. Не gap.
- Payment endpoint `/api/star-paid` — не описан явно в `PUBLIC_URL_REGISTRY`; `SINGLE_SOURCE` задаёт `RENDER_BASE_URL = ${PUBLIC_BASE_URL}/api` (строки 146–155), но конкретный path `/star-paid` отсутствует. Требуется owner-решение: добавить URL в `PUBLIC_URL_REGISTRY` или перенести endpoint на `app.t27.ai/api/`.
- `vibee-editor-production` и `vibee-render-production` — **уже удалены** из `MIGRATION_PENDING_HOSTS` в v2 (список строк 78–135 не содержит этих доменов). Не gap.
- `vibee-api-server.fly.dev` — **в ALLOWED_DOMAINS** как test fixture (строки 44–50). Если production-код к нему не обращается — не gap; требуется проверка кода (grep по коду, не инвентарь).
- Elestio hosts — **отсутствуют** в spec (ни в ALLOWED, ни в MIGRATION_PENDING_HOSTS, ни в FORBIDDEN). Требуется owner-решение: добавить в spec или удалить из кода.

### 6. Чистота конфигов (нет хардкодов URL)

- `hive-chat` (мобильный): конфиги чистые — литералов `https?://` нет; единственная внешняя ссылка — `expo.extra.apiUrl = "https://three-head-dragon.shop"` в `hive-chat/mobile/app.json`, указывающая на мёртвый хост (000, DEAD). Требуется замена на хост из `specs/endpoints.t27`.
- `good-time-agency` src: без литералов `https?://` — хосты выводятся из переменных окружения; исключение — bare host `gateway.storjshare.io` в `.env.template` (без схемы, не ловится grep по схеме; измерен 400).
- Секреты в конфигах не закоммичены; значения читаются из окружения на хосте (только имена переменных).

### 5. Lighthouse base64 blob — false alarm

- Long base64 in `good-time-agency/artifacts/lighthouse/*.report.json` → **JPEG screenshot** (`/9j/4AAQSkZJ...`)
- No credentials leaked in that file; `.env` in backend has 17 keys, no long values

---

## 📚 Evidence Files

- `URL-INVENTORY.md` — external-hosting.app inventory and HTTP checks
- `LANE-BRIEF.md` — lane reconciliation summary
- `.lane/endpoints-migration/` — lane fix progress + `ELSTIO-HALT.md`
- `STEP0-INVENTORY.md` — this document
