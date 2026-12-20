---
name: doctor
description: Daily production health check for the multi-bot Telegram platform on platform. Diagnoses bot availability, deployment health, provider status, billing/debt, and critical errors.
---

# 🩺 /doctor — Production Health Diagnostic

## When to Use This Skill

Invoke `/doctor` (or load this skill) when:

- A user says "бот не отвечает" / "bot is not responding"
- Daily autonomous monitoring fires (`/loop 1d /doctor`)
- Before/after deployment to confirm production is healthy
- Suspicious errors appear in platform logs
- Provider or payment flows behave oddly

## Quick Diagnosis — Run These Checks in Order

### 1. platform deployment status

```bash
platform deployment list 2>&1 | head -10
platform status 2>&1 | head -10
```

Expected: latest deployment is `SUCCESS` and health returns `200`.

### 2. Health endpoint

```bash
BASE="https://999-multibots-telegraf-production-2008.up.platform.app"
curl -s "$BASE/health"
curl -s "$BASE/api/health"
```

Expected: `{"status":"UP", ...}` with HTTP 200.

### 3. Bot token validity & webhook conflict

Some bots may live on **our own Bot API server** (`BOT_API_LOCAL_BOTS`,
`deployment/telegram-bot-api/README.md`). Such a bot must NEVER be asked on the
cloud: a cloud request more than 10 minutes after its logOut logs it back in
there and splits its updates between two servers. Its server is on the private
network, out of reach from here. So the host comes from the bot service's own
variables, per token, and a bot that is not on the cloud is skipped -- as is
every bot when those variables cannot be read:

```bash
KV=$(platform variables --service 999-multibots-telegraf --kv 2>/dev/null)
CLOUD=$(node -p 'require("./scripts/lib/telegram-api.cjs").CLOUD_API_ROOT')
for i in $(seq 1 20); do
  TOKEN=$(printf '%s\n' "$KV" | grep "^BOT_TOKEN_${i}=" | cut -d= -f2-)
  [ -n "$TOKEN" ] || continue
  ROOT=$(printf '%s\n' "$KV" | BOT_API_TOKEN="$TOKEN" node scripts/lib/telegram-api.cjs api-root --env-from-stdin 2>/dev/null)
  if [ "$ROOT" != "$CLOUD" ]; then
    echo "BOT_TOKEN_${i}: on our own Bot API server, or the config is unreadable -- not checked from here"
    continue
  fi
  echo "BOT_TOKEN_${i}:"
  curl -s "${ROOT}/bot${TOKEN}/getMe"
  curl -s "${ROOT}/bot${TOKEN}/getWebhookInfo"
done
```

Expected: `getMe.ok == true` and `webhook_url` is empty (polling mode).
If `webhook_url` is set on a bot the loop above resolved to the cloud → delete
it, with the same `ROOT`:

```bash
curl -s -X POST "${ROOT}/bot${TOKEN}/deleteWebhook?drop_pending_updates=true"
```

If `pending_update_count` > 50 → possible 409 conflict or downtime backlog.

A bot skipped above is checked from inside: its boot line
`Bot API: listed bot <id> answers; launching it` and the `[bot-api]` lines of
the server monitor in `platform logs --service 999-multibots-telegraf`, and
`platform logs --service telegram-bot-api`.

### 4. Provider health

```bash
curl -s "$BASE/api/providers"
```

Expected: all essential providers `healthy: true` or `status: "up"`. Investigate `fal`, `replicate`, `openai`, `elevenlabs`, `heygen` first.

### 5. Billing / platform debt

```bash
curl -s "$BASE/api/billing"
```

Expected: no owner has debt > 500⭐ for more than 3 days. Auto-disable threshold: 500⭐.

### 6. Recent errors in platform logs

```bash
platform logs --lines 200 2>&1 | grep -iE "error|❌|CRITICAL|fail|unhandled|rejection|409|conflict" | tail -30
```

## Decision Matrix

| Symptom           | Likely Cause                      | Action                                                     |
| ----------------- | --------------------------------- | ---------------------------------------------------------- |
| Health non-200    | Container crash / port misconfig  | Check `platform logs -d`, verify `PORT`/`API_PORT`, restart |
| Bot 409 Conflict  | Two instances polling same token  | Stop old deploy, delete webhook, redeploy single replica   |
| Bot token INVALID | Token revoked in @BotFather       | Update `BOT_TOKEN_N` in platform vars, redeploy             |
| Provider DOWN     | API key empty, rate limit, outage | Check Infisical secret, balance, provider status page      |
| Debt > 500⭐      | Unpaid platform fees              | Notify owner; bot may auto-disable                         |
| Webhook URL set   | Previous webhook not cleaned      | `deleteWebhook?drop_pending_updates=true`                  |

## Common Fixes

### Fix 409 Conflict (duplicate polling)

1. Ensure only ONE platform replica: `numReplicas = 1` in `platform.toml`.
2. Delete webhooks for all tokens (script above).
3. Stop any local dev / old Fly.io instance.
4. Redeploy: `platform up`.

### Fix stale BASE_WEBHOOK_URL

If `BASE_WEBHOOK_URL` still points to old Fly.io URL:

```bash
platform variables --set "BASE_WEBHOOK_URL=https://999-multibots-telegraf-production-2008.up.platform.app"
```

### Fix missing Inngest webhook

Update Inngest Cloud endpoint to:

```text
https://999-multibots-telegraf-production-2008.up.platform.app/api/inngest
```

## Output Template

When `/doctor` runs, report results using this structure:

```
🩺 /doctor — <timestamp>
✅ / ⚠️ / ❌ Deployment: <status>
✅ / ⚠️ / ❌ Health: <HTTP code> <JSON summary>
✅ / ⚠️ / ❌ Bots: N/10 healthy
✅ / ⚠️ / ❌ Providers: <list any down>
✅ / ⚠️ / ❌ Billing: total debt X⭐, owners above threshold: ...
✅ / ⚠️ / ❌ Errors (last hour): count / none
Action items:
1. ...
2. ...
```

## Пишем на .t27

**Владелец, 07.10.2026: «все пишем на .t27».** Число, порог, правило, цена,
лимит, порядок на экране -- всё, что в этой теме решает поведение, пишется
спекой `.t27` ПЕРВОЙ (в `gHashTag/t27`); хост импортирует числа из вывода
`t27c gen-ts`, а тест гоняет каждый `test` спеки против кода. Код без спеки --
долг, а не норма. Как именно, законы и ловушки -- только в навыке
`t27-spec-first`: здесь указатель, не копия правила.

## Related Resources

- platform dashboard: https://platform.com/project/564d9ebd-7aa8-44fe-93ec-e0b03c87158d
- Production URL: https://999-multibots-telegraf-production-2008.up.platform.app
- Fly.io backup (currently suspended): `flyctl status --app 999-multibots-telegraf`
- See also: [[autonomous-monitor]], [[error-recovery-debugging]], [[production-deployment]]
