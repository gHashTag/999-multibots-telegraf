# Краткий бриф: исправление адресов и интеграция с t27/endpoints.t27

**Цель:** Обеспечить соответствие прод-сборки `specs/endpoints.t27` как единому источнику правды по всем адресам (бот ↔ Mini App ↔ рендер), с проверкой `scripts/check-endpoints.mjs` и устранением хардкод-адресов.

**Замер 19.12.2026.** Источник: `specs/endpoints.t27` (247 строк).

## 🔍 Ситуация на ветке (`feat/endpoints-migration`)

### ✅ Уже сделано (9 коммитов за 4 дня)

- **12.18–19**: `scripts/check-endpoints.mjs` (211 строк) реализован и привязан к `lefthook.yml:102-104`
- **12.18**: Удалены 149→74 файлов с `*.railway.app` из репозитория
- **12.18**: Все вызовы в `src/handlers/paymentHandlers/index.ts` теперь выводятся из RENDER_BASE_URL
- **12.18**: HOST registry зарегистрирован, сервисы Railway деактивированы
- **12.19**: Глоб `allow` в `check-endpoints.mjs` разширён для тестовых Railway-хостов

### 🔄 Текущее состояние ветки (измерено 19.12)

| Параметр                                | Значение на ветке                 | Пояснение                                                  |
| --------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| `*.railway.app` в `src/`                | **7 файлов**                      | все — тест fixtures с `endpoints-ok:` или legacy-документы |
| `check-endpoints.mjs`                   | ✅ запускается на pre-commit      | проверяет forbidden-домены и SECRET_REGISTRY               |
| `src/handlers/paymentHandlers/index.ts` | ✅ `RENDER_BASE_URL`              | константа, fallback на `app.t27.ai`                        |
| `src/utils/production-startup.ts:429`   | ❌ `test-render-farm.ru` fallback | **ОПАСНО**: остаётся в коде, endpoint 000                  |
| `lefthook.yml`                          | ✅ шаг `check-endpoints`          | блокирует коммиты с нарушениями                            |
| `specs/endpoints.t27`                   | 🔄 есть стейджд-диф (122 строки)  | закоммичено 2024-09-24                                     |

### ⚠️ Что на ветке осталось сделать

1. **Fallback на `test-render-farm.ru`** → `src/utils/production-startup.ts:429`
2. **Staged modifications** → `specs/endpoints.t27` имеет 122 линии изменений (которые не закоммичены)
3. **Rebase на свежий `main`** → ветка была создана на основе `lane/dsh-task`, сейчас `main` на PR #4025 → stale на ~1000 PRs
4. **Проверка в проде** → `https://app.t27.ai/api/star-paid` отвечает, а не 404 Railway

## 🔬 Что проверил на ветке (факты)

- **railway.app files in src**: 7 файлов = test fixtures + comments → не нарушений
- **Денежный обработчик**: `src/handlers/paymentHandlers/index.ts:53` → `RENDER_BASE_URL` или fallback `app.t27.ai`
- **Webhook путь**: `src/bot.ts:299` → `WEBHOOK_DOMAIN` fallback остаётся прод-хост
- **Gateway**: `check-endpoints.mjs` → читает запрещённые хосты из `specs/endpoints.t27`
- **Производство (main)**: **нет `check-endpoints` воркфлоу** → основная причина почему lane нужен

## 🧪 Замер prod-состояния (на `main` сейчас)

```bash
$ curl -m 10 https://vibee-render-production.up.railway.app/api/star-paid
404 Application not found
$ curl -m 10 https://app.t27.ai/api/star-paid
401 {"error":"internal_only"}
```

**На main** (prod-сборке):

- ❌ Платёжные обработчики вызывают **404 мёртвый Railway**
- ❌ нет `check-endpoints.mjs` в lefthook
- ❌ `test-render-farm.ru` fallback в production-startup.ts:429

## ⚡ Блоки работы (приоритет по цене)

### 1. Fix production-startup fallback (1 шаг)

```bash
# Заменить строку в .utils/production-startup.ts:429
-   webhookDomain: process.env.WEBHOOK_DOMAIN || 'http://test-render-farm.ru',
+   webhookDomain: process.env.WEBHOOK_DOMAIN || undefined,
```

**Важно:** фолбэк мёртвый (`000`), лучше бить в prod, чем в 000.

### 2. Staged `specs/endpoints.t27` review

- 122 строки изменений → проверить соответствует ли версия на ветке прод-нюансам
- Если да: коммитить. Если нет: откатить или исправить.

### 3. Rebase + prod test

```bash
git rebase -i origin/main
# Запустить check-endpoints.mjs на ветке — должно пройти
curl -m 10 https://app.t27.ai/health # ожидать 200
```

### 4. Merge и prod deploy

```bash
# Выкатить feat/endpoints-migration в main
# Проверить что ~5 мин. после этого:
# - check-endpoints.mjs блокирует pre-commit
# - оплаты идут через RENDER_BASE_URL
# - вебхук без fallback хоста
```

## 💥 Скорый риск (без Merge)

- **Деньги продолжат идти в мёртвый хост** → оплата -> 404 -> кошелёк `user_tokens` не обновится
- **Вебхук остаётся на fallback** -> prod живёт на polling, а не webhook
- **Нет чекера в main** → любой коммит случайно вернёт railway.app

---

**Результат:** единая точка адреса (`specs/endpoints.t27`) + gate на commits + платёжный путь на `app.t27.ai`.

**Важно:** ветка решает две критичные проблемы (`main` сейчас 404 и dead endpoints, fallback хост 000). Прод — только на lane.
