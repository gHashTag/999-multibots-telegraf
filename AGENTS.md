# AGENTS.md — how an agent works in this repository

Written 2026-09-07. Updated 2026-12-08 with the .t27 gate pattern, the VPS
infrastructure layout, and the owner decisions on language and startScene.
Everything here was measured, not assumed. Where a number appears, it came from
a live query or a run, and the date is given.

`CLAUDE.md` describes the project. This file describes **working in it**: the
gates you must pass, the traps that have already cost time, and the mission the
work serves.

---

## Swarm focus: T27 OS and its self-improvement (owner, 2026-10-20)

Every bee, lane and the Queen puts its capacity into T27 OS and the loop that improves it, until the owner says otherwise.

- **What T27 OS is:** the instrument panel through which the project is worked on and watched, written in `.t27` and built by `t27b`: 27 petals = 27 tools `t27<letter>`, each page 100% widgets, every widget carrying its pinned agents, an own agent chat on every page, GOD MODE evolution, one UI for desktop, site and FPGA. The rules and the plan live in gHashTag/t27: `AGENTS.md` (section "T27 OS") and `.claude/skills/t27os/SKILL.md`.
- **Epics:** gHashTag/t27#11037 (T27 OS), gHashTag/t27#11275 (the panel), gHashTag/t27#11326 (T27 OS on the FPGA, built by t27b), gHashTag/t27#11315 (release and self-update).
- **How to pick work:** take the next gap the Queen board shows (`specs/t27os/evolve.t27` order: red master, blocked domain, stale seal, unowned paths, a letter with no instrument, a spec no widget shows), or an open 4-heading issue under those epics. One lane per letter; never more lanes than the kernel's agent cap for the machine (`specs/t27os/kernel.t27`).
- **Laws do not change:** logic only in `.t27` (generated targets plus thin glue), DRY, tests and seals, `Closes #N`, verify locally and land through our own git (golden chain, one batched GitHub push), no secrets, English only, matte glass everywhere in the UI, numbers only with the command that measured them.
- **Self-improvement:** every change should leave the system better at improving itself: record what was learned (experience log), and turn a fix that recurs into a rule, a test or a spec.
- **In this repository:** Telegram, CRM, media and payment surfaces for the Y (yield) and Z (docs) petals; agent keys and free tiers come from the T27 OS key master (`specs/t27os/keys.t27` in gHashTag/t27).

## 1. The mission

**t27 is the central repository. trios is secondary.**

The goal is that files are **generated from `.t27` specifications** rather than
written by hand. When somebody connects their repository, it is scanned for
logic that already exists as a spec; what is missing gets a spec written and
contributed back to the common bank. That is how the same code stops being
written twice in two places, and it is the engine of the language.

---

## 2. Language

**Code is English. Conversation is Russian.**

- Identifiers and comments: English. Enforced by `scripts/no-cyrillic-guard.cjs`
  on every commit. Cyrillic is allowed **inside string literals** (the product
  is bilingual) and on any line carrying the marker `cyrillic-ok`.
- Commit messages: English. Enforced separately on `commit-msg`.
- User-facing text: through the dictionary in `player/src/atoms/language.ts`,
  never baked into markup. The app opens in **English by default** —
  `getInitialLanguage` returns `'en'` unless the browser asks for Russian.
  `t('key', { n: 4 })` substitutes `{n}`.

The repository still contains a great deal of older Russian code. The guard is a
**ratchet**: it inspects only lines a commit adds, so old code is left alone.
Do not mass-rename it — see the trap in §5.

### OWNER DECISION 2026-12-08: do not change the language default

`RUSSIAN_WHEN_UNSTATED = 'ru'` in `src/helpers/senderOf.ts` is the **original
product design**, not a bug. Do not change it to `'en'` without a dedicated
language redesign that includes: a `/language` command, priority order
(`stored user choice → Telegram language_code → browser language → en`),
and persistence of the user's explicit choice.

**`startScene` (`src/scenes/startScene/index.ts`) is NOT dead code.** It is
entered from `aiPhotoshopScene:5944`, `avatarTransformScene:3018`,
`checkBalanceScene:454,482` (escape flows), referenced in `SceneRegistry:813`,
`pricingStrategies.ts:33`, and the referral `service_type` values. Removing it
without a dedicated migration PR with full flow coverage would break
critical user scenarios.

---

## 3. The .t27 spec pattern (the law of this repository)

**Owner 2026-10-09: "write the logic in .t27 and in no other way".**

Every decision law lives in a `.t27` spec, is compiled to WASM, and the host
imports the compiled logic. The pipeline:

```
spec.t27  →  t27c test-report  (spec tests pass)
         →  t27c gen-ts        (typed constants: <id>.gen.ts)
         →  scripts/t27-logic.mjs  (Zig → wasm32 → <id>.logic.ts)
         →  binding test       (every spec test title VERBATIM as an `it`)
         →  runner <id>.mjs    (imports gen + logic; host-imports law)
         →  check-t27-specs.mjs  (all laws must hold)
```

### Rules for writing a .t27 spec

1. **Dialect: booleans, ints, and `if`/`return` only.** No string functions
   (`str_starts_with` does not exist). The host parses strings and passes
   booleans; the spec judges the decision.
2. **Every `test` title must appear VERBATIM as an `it` title in the binding
   test.** Byte-exact, straight apostrophes only (no `’`). The checker
   (`binding-titles` law) rejects curly ones.
3. **The runner file (non-test) must import the generated module.**
   The `host-imports` law requires a non-test file importing the gen module.
4. **Fail-closed default:** every fn answers "may this happen?" and defaults
   to NO. An unknown combination credits nothing, ships nothing, admits nothing.
5. **Honest failures:** distinguish "we stopped waiting" (timeout) from
   "the service refused" (key error) from "the tool refused" (tool error).
   A failed call is never reported as a refusal.
6. **Comments are allowed** in the spec header but must NOT contain dead-host
   literals (the url-gate scans for those and would count the spec itself).
   Use `URL_GATE_DEAD_RE` as a reference instead.
7. **Vendored spec must be byte-identical to upstream** (`~/t27/specs/`).
   The `t27-same` law enforces this.

### Deployed gates (as of 2026-12-08)

| Gate                 | Spec ID                           | Laws                  | Tests | PR    |
| -------------------- | --------------------------------- | --------------------- | ----- | ----- |
| deploy-gate          | `automation/deploy-gate`          | ship_stage + rollback | —     | #4138 |
| ci-bridge            | `automation/ci-bridge`            | CI contract           | —     | #4138 |
| feed-gate            | `automation/feed-gate`            | 6                     | 12/12 | #4140 |
| payment-gate         | `automation/payment-gate`         | 7                     | 18/18 | #4141 |
| access-gate          | `automation/access-gate`          | 13                    | 24/24 | #4142 |
| model-switch-gate    | `automation/model-switch-gate`    | 12                    | 22/22 | #4143 |
| url-gate             | `automation/url-gate`             | 7                     | 12/12 | #4149 |
| trinity-agent-gate   | `automation/trinity-agent-gate`   | 11                    | 19/19 | #4145 |
| crm-sweep-gate       | `automation/crm-sweep-gate`       | 14                    | 25/25 | #4148 |
| browser-session-gate | `automation/browser-session-gate` | 15                    | 23/23 | #4159 |

**Total: 99 bound specs, every law holds, 10 still unbound** (cited from code,
need upstream format migration).

### The URL gate (dead-host scan)

`automation/url-gate` refuses to ship a bundle or bot source carrying dead
hosts. The blocklist lives in `URL_GATE_DEAD_RE` inside
`bin/helpers/deploy-bot.sh` (escaped, so the scan does not count the script's
own definition). Both deploy scripts call the compiled gate before shipping.

**Never add a dead host literal in plain text to any source file.** The scan
counts every occurrence outside test fixtures. If you need to mention a dead
host in a comment, reference `URL_GATE_DEAD_RE` instead.

### The mirror law (t27-same)

Vendored `.t27` specs must be byte-identical to upstream (`~/t27/specs/`).
The `t27-same` law compares them and fails on drift. When editing a spec,
edit the upstream file first, then copy byte-exact to the vendored location.

---

## 4. The gates (every commit)

Every commit runs `lefthook run pre-commit`: secrets, prettier, eslint,
`tsc --noEmit`, `no-cyrillic`, and `check:player-types`.

`check:player-types` is a **ratchet with a baseline** (currently 5). When it
falls, lower the baseline in the same commit — the script says so itself. Never
raise it.

⚠️ **`npx lefthook run pre-commit` by hand discards uncommitted work.** On a
failed check it restores files from the index and unstaged edits are gone.
**Commit first, then run hooks.**

---

## 5. VPS infrastructure (givel-vps at 130.17.9.230)

### Containers (Docker, network `t27ai-net`)

| Container      | Image                | Port      | Status    |
| -------------- | -------------------- | --------- | --------- |
| `t27ai-bot`    | `t27ai-bot:local`    | 8092→3000 | healthy   |
| `t27ai-render` | `t27ai-render:local` | 8090→8080 | healthy   |
| `t27ai-editor` | `t27ai-editor:local` | 8099→8080 | running   |
| `t27ai-ladder` | `t27ai-ladder:local` | 8091→8080 | healthy   |
| `t27ai-db`     | `postgres:16-alpine` | 5432      | Up 4 days |

### System services (systemd)

| Service                 | Port | Purpose                                 |
| ----------------------- | ---- | --------------------------------------- |
| `t27ai-bot.service`     | —    | Docker wrapper for the bot container    |
| `t27ai-render.service`  | —    | Docker wrapper for the render container |
| `t27ai-browser.service` | 3010 | Browser agent API (CDP + Chromium)      |

### Caddy (reverse proxy)

Routes on `app.t27.ai`:

- `/health`, `/api/*`, `/mcp`, `/s3*`, `/proxy/*` → render (8090)
- `/browser-api/*` → browser agent (3010)
- `/reels/*` → file server (`/opt/givel-leadbot/reels_out/`)
- Everything else → editor (8099)

### Env files

| File                            | Contents                                                  |
| ------------------------------- | --------------------------------------------------------- |
| `/opt/t27ai-render/bot.env`     | `BOT_TOKEN_12`, Infisical credentials, GLM key            |
| `/opt/t27ai-bot/db.env`         | `DATABASE_URL`, `TOKENS_DATABASE_URL`, `BASE_WEBHOOK_URL` |
| `/opt/t27ai-bot/render-key.env` | `RENDER_API_KEY`, `PUBLIC_URL`                            |

### Deploy workflow

```
git push → GitHub Actions vps-deploy.yml
  → deploy-bot.sh (bot) / deploy-editor.sh (editor)
    → url-gate scan (dead hosts) → refuse if any
    → docker build on runner → docker save | gzip → scp to VPS
    → docker load → recreate container
    → health probe → menu-button smoke
    → deploy-gate: stage=shipped / rollback=required
```

### Token management

The bot token (`BOT_TOKEN_12`) lives in `/opt/t27ai-render/bot.env`.
**Docker containers snapshot env at creation** — `docker restart` does NOT
re-read env files. To apply a new token: `docker rm -f t27ai-bot && docker run
…` (recreate, not restart).

Tokens have been revoked/regenerated twice in one day (2026-12-08). When the
bot goes silent and `getMe` returns 401, ask the owner for a fresh token from
@BotFather.

---

## 6. Measure before you build

The habit that has paid off most in this repository.

When you cannot measure something, say so in the code where somebody will look.

---

## 7. Traps that have already cost time

**`\b` is an ASCII word boundary.** In JavaScript a `\b…\b` pattern around
a non-Latin name matches nothing, and the substitution silently does not happen.

**`=` compares in SQL and assigns in JavaScript.** A generated predicate using
`=` writes instead of comparing and always returns truthy.

**Non-ASCII identifiers break bash.** `local имя` fails in zsh.

**A word-map rename mangles prose.** Map long unique identifiers only.

**A mutation that does not apply is not a result.** Always assert the mutation
landed before believing "survived".

**Shell quoting eats `node -e` scripts.** Write the script to a file.

**Docker containers snapshot env at creation.** `docker restart` does NOT
re-read `--env-file`. You must `docker rm` + `docker run` to pick up env
changes. This cost 2 hours on the bot token fix (2026-12-08).

**esbuild strips comments.** A fix verified by searching for a comment string
in the bundle will find nothing — esbuild strips comments during minification.
Verify by checking the actual logic (variable values, function behavior), not
comment text.

**Docker build caching ignores `--no-cache` if the SSH connection drops.**
The build may complete on the VPS but the SSH session dies. Use
`nohup bash -c "docker build … > /tmp/build.log 2>&1" &` and poll the log.

**Vite reads `.env.local` with HIGHER priority than `.env`.** If `.env` has
the fix but `.env.local` has the old value, the old value wins silently.
Check for BOTH files.

**`.env` and `.env.local` are gitignored.** CI builds from a fresh checkout
never see them. Pin critical env vars in the deploy script
(`export VITE_API_URL="${VITE_API_URL:-https://app.t27.ai}"`), not in env files.

**Vite embeds env vars at BUILD time, not runtime.** Changing the env file
after the bundle is built has no effect. Rebuild required.

---

## 8. Tests

`.claude/skills/blind-guards/SKILL.md` is the long version. The short version:

- A test that cannot fail is not protection.
- A fake database must parse the query it was given.
- Assert quantity, not presence.
- Test clock and code clock must be on the same scale.
- A test that runs git inherits the hook's `GIT_DIR`.

---

## 9. Rules that do not bend

- **Never `git push --force`.** Pull requests only.
- **Never put a secret in a tracked file.**
- **Clients must not know about other clients.**
- **Fail closed.** If you cannot tell who is asking, show nothing.
- **Silence is not zero.** An unreachable service and a quiet one look identical
  on a dashboard and mean opposite things.
- **Links to the app open inside Telegram.**
- **No dead-host literals in plain text.** The url-gate scans every source file
  and refuses to ship if any are found. Reference `URL_GATE_DEAD_RE` instead.
- **`startScene` is NOT dead code.** Removing it breaks critical user flows.
- **Do not change `RUSSIAN_WHEN_UNSTATED`** without a dedicated language
  redesign GO from the owner.

---

## 10. Where things live

| What                  | Where                                                   |
| --------------------- | ------------------------------------------------------- |
| Roles and visibility  | `apps/vibee-editor/render/src/hive/roles.ts`            |
| Event journal         | `apps/vibee-editor/render/src/hive/journal.ts`          |
| Navigation (one list) | `apps/vibee-editor/player/src/lib/primaryNavigation.ts` |
| Dictionary            | `apps/vibee-editor/player/src/atoms/language.ts`        |
| Shell for daily work  | `bin/tri`                                               |
| .t27 specs (bot)      | `src/spec/`, `deployment/ci-bridge/spec/`               |
| .t27 specs (render)   | `apps/vibee-editor/render/src/spec/`                    |
| .t27 specs (player)   | `apps/vibee-editor/player/src/spec/`                    |
| .t27 specs (upstream) | `~/t27/specs/`                                          |
| Spec checker          | `scripts/check-t27-specs.mjs`                           |
| Logic compiler        | `scripts/t27-logic.mjs`                                 |
| Deploy bot            | `bin/helpers/deploy-bot.sh`                             |
| Deploy editor         | `bin/helpers/deploy-editor.sh`                          |
| URL gate runner       | `deployment/ci-bridge/url-gate.mjs`                     |
| Browser agent         | `/opt/t27b-browser-agent/` on VPS                       |
| Browser API           | port 3010 (loopback), Caddy route `/browser-api/*`      |

---

## 11. Open epics

- #2131 — Onboarding through GitHub
- #2132 — The hive journal
- #2133 — Release readiness
- #2134 — The game tab
- #2135 — The Queen plans with the owner

---

## 12. Self-testing via userbot (MANDATORY after any UI text change)

**Skill:** `userbot-e2e-test` (loaded via `skill_view`). Script: `scripts/e2e/userbot-e2e.ts`.

Every PR touching `src/navigation/`, `src/middlewares/languageMiddleware.ts`,
`src/setCommands.ts`, `src/navigation/helpers/startGreeting.ts`, or
`src/navigation/topics/engine.ts` MUST be verified with a real userbot E2E
test before declaring "done". Health checks are not enough: a health check
confirms the process is alive, not that the user sees the right words.

### How it works

Connect to Telegram via GramJS (MTProto) as a **real user** (session stored
in `tg_sessions` table), send `/start` to `@t27ai_bot`, read the bot's reply,
and assert its content.

### How to run

```bash
# Read session string from the DB
ssh givel-vps "docker exec t27ai-db psql -U t27ai -d t27ai -t -c \"SELECT session FROM tg_sessions WHERE telegram_id = '144022504';\""

# Run the test
TG_API_ID=... TG_API_HASH=... TELEGRAM_SESSION_STRING=... npx tsx scripts/e2e/userbot-e2e.ts
```

### What it asserts (19 checks)

After `/start`:

- Contains `Agent`, `Club`, `Profile` (English names)
- Does NOT contain `Улей`, `Штурман` (removed)
- Contains `t27.ai` reference
- Has web_app buttons pointing to `app.t27.ai`
- No Railway URLs in buttons

After `/price`: reply is not empty.

After `/browser`: web_app buttons on `app.t27.ai`, no Railway URLs.

### Rules

1. Do NOT send more than 1 message per 5 seconds (Telegram rate limit).
2. Do NOT use in CI — sends real messages visible to users.
3. Assert on substrings, not exact full text.
4. Session string is a SECRET — never in a tracked file.

### When this is mandatory

- After changing `languageMiddleware.ts` (language default)
- After changing `startGreeting.ts` (greeting text)
- After changing `setCommands.ts` (command descriptions)
- After changing `engine.ts` (topic names)
- After changing `senderOf.ts` (language fallback)
- After any PR touching `src/navigation/` or `src/middlewares/`

---

## 13. Awaiting owner GO (deferred, not forgotten)

| Item                      | What is needed                                               |
| ------------------------- | ------------------------------------------------------------ |
| Language default redesign | `/language` command, priority order, persistence             |
| STT/vision probe          | Endpoint + credentials + infrastructure access               |
| Browser full integration  | Wire `Browser.tsx` → `/browser-api/*` (render session + CDP) |
| startScene migration      | Dedicated PR with full flow coverage before removal          |
| Disk monitoring           | VPS at 86% (17G free of 119G)                                |
