# AGENTS.md — how an agent works in this repository

Written 2026-09-07. Everything here was measured, not assumed. Where a number
appears, it came from a live query or a run, and the date is given.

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

The bank, measured 2026-09-07: **760 specs**, 216 982 lines, across five
engines — t27 (575), tri-net (113), trinity-fpga (64), tt-trinity-corona (5),
trinity (3). Health: 522 ok, 235 warn, 3 fail.

The Queen at `t27.ai/#/queen` judges the code and keeps the board. Her live data
is at `trios-agent-server-production.up.railway.app/queen/*`.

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

---

## 3. The gates

Every commit runs `lefthook run pre-commit`: secrets, prettier, eslint,
`tsc --noEmit`, `no-cyrillic`, and `check:player-types`.

**They were switched off until 2026-09-07.** `core.hooksPath` pointed at
`.husky`, so lefthook never received the hook, and `.husky/pre-commit` printed
"all checks passed" while `pnpm exec lint-staged` failed on every single commit
with its exit code unchecked. A gate that reports success while doing nothing is
worse than no gate, because people trust it.

The moment it started running it found 39 real type errors from one missing
field and a `ReferenceError` waiting in the SOUL editor.

`check:player-types` is a **ratchet with a baseline** (currently 5). When it
falls, lower the baseline in the same commit — the script says so itself. Never
raise it.

⚠️ **`npx lefthook run pre-commit` by hand discards uncommitted work.** On a
failed check it restores files from the index and unstaged edits are gone. It
silently reverted two files in one session. **Commit first, then run hooks.**

---

## 4. Measure before you build

The habit that has paid off most in this repository.

- The journal was built only after establishing that **no event log exists** —
  of 19 tables in Supabase not one is one, and `ai_requests` / `bot_skills_log`,
  which code writes to, are absent from the database entirely.
- The hive tab calls `t27.ai` and the Queen **directly** because both were
  checked and answer `access-control-allow-origin: *`. No proxy was needed.
- No coverage percentage was invented for the game, because the join was tried
  and **does not work**: a spec's `module` is a spec name, not a repository
  path, and matching by last path segment hits 13 of 115. A wrong number that
  looks authoritative is worse than an absent one.

When you cannot measure something, say so in the code where somebody will look.

---

## 5. Traps that have already cost time

**`\b` is an ASCII word boundary.** In JavaScript (and in perl without
`-CSD` plus `use utf8`) a `\b…\b` pattern around a non-Latin name matches
nothing, and the substitution silently does not happen.

**`=` compares in SQL and assigns in JavaScript.** A generated predicate using
`=` writes instead of comparing and always returns truthy.

**Non-ASCII identifiers break bash.** `local имя` fails in zsh. This has cost
five separate incidents; `bash -n` does not catch it, only running does.

**A word-map rename mangles prose.** Short common words in the map get
substituted _inside_ comments and test names. Map long unique identifiers only,
then grep for mixed-language lines.

**A mutation that does not apply is not a result.** Always assert the mutation
landed (`grep -q` for the new text) before believing "survived". Two false
"survived" reports in one session sent work chasing tests that were fine.

**Shell quoting eats `node -e` scripts.** Single quotes inside a single-quoted
shell string terminate it. Write the script to a file.

---

## 6. Tests

`.claude/skills/blind-guards/SKILL.md` is the long version and should be loaded
before editing any test. The short version:

- A test that cannot fail is not protection, it is a picture of protection.
  Break the real code and check the test goes red.
- A fake database must **parse the query it was given**, not hold its own copy
  of the rule. A fake with its own copy let a real mutation through.
- Assert quantity, not presence. "and N more" was still printed when the
  truncation was removed.
- If code chooses from a set, the test's set must have **more than one**
  element — otherwise `max` and `min` are indistinguishable.
- Test clock and code clock must be on the same scale.
- A flaky neighbour is worse than a failing test: it teaches people to re-run
  until green, and then a real regression gets re-run away too.
- **A test that runs git inherits the hook's `GIT_DIR`.** The pre-push gate
  runs related tests inside a git hook, where `cwd` does not beat `GIT_DIR`:
  a `git config user.name t` in a temp repo wrote the REAL shared config
  (2026-09-22). Strip every `GIT_*` from the env of each git call and spawned
  script, pass the identity as `git -c user.name=…`, and prove it with
  `GIT_DIR=<throwaway>/.git npx vitest run <file>` (#2829).

---

## 7. Rules that do not bend

- **Never `git push --force`.** Pull requests only.
- **Never put a secret in a tracked file.** A value that lands in one must be
  **rotated**, not deleted. Read secrets from Railway (`railway variables --kv`)
  or Infisical.
- **Clients must not know about other clients.** `users` is ONE table for the
  whole platform — 2380 people across sixteen bot owners — and the separation
  happens at read time. Ask `src/hive/roles.ts`; never re-derive the rule.
- **Fail closed.** If you cannot tell who is asking, show nothing. Not a
  summary: a platform summary also tells them about other people.
- **Silence is not zero.** An unreachable service and a quiet one look identical
  on a dashboard and mean opposite things. Say which.
- **Links to the app open inside Telegram.** The app knows a person only by
  Telegram's signed launch data, so `app.t27.ai` opened in a phone browser
  does not work (owner, 2026-09-22). A person gets a `web_app` button in a
  private chat, or `appLinkFor(bot, route)` everywhere else
  (`t.me/<bot>?start=app_<route>`, or `?startapp=` once the bot has a Main
  Mini App) -- never the bare host. Recipe:
  `.claude/skills/links-open-in-telegram/SKILL.md`; the guard is
  `src/__tests__/guards/noRawAppHostInUserText.test.ts`.

---

## 7a. Releases: from this machine, in about a minute

**Owner, 2026-12-26:** a finished task is committed, shipped and pushed to
`main` at once, then checked on production in a browser. Nobody is asked
"shall I deploy?". Prices, refunds, `.env`, `ADMIN_IDS`, deleting data and
opening a closed feature to everyone still need a yes.

```bash
bash bin/helpers/ship-local.sh src/pages/Agents src/lib/mcpClients   # app + services
SHIP=app bash bin/helpers/ship-local.sh src/pages/Agents             # the app alone
```

Before it sends anything the script opens the built files in headless Chrome and
stops when the app does not get past its loader. `NOT CHECKED` in the log means
this machine had no Chrome: open the app by hand after the release.

Run it in a clean clone at the commit to ship. It tests and builds side by
side, sends the VPS only the files it lacks, reads production back and pushes
the same commit to `main` through the pre-push hook. Nothing is built on GitHub
or, but for a file copy into nginx, on the VPS.

Measured 2026-12-26 on the owner's Mac:

| Step                          | Before              | Now                        |
| ----------------------------- | ------------------- | -------------------------- |
| Tests and build               | one after another   | 9 s, side by side          |
| Upload of the app             | 101 MB, every time  | 852 KB, 64 of 160 files    |
| Upload, image, restart, check | over 3 min          | 48 s                       |
| App and services live         | about 5 min         | 74 s                       |
| Clone of the site repository  | over 8 min, stopped | seconds, from a local copy |

### What makes it fast, and where that comes from

- **Move only what changed.** 98 of the 101 MB of `dist` are video and music.
  Slacker (Harter et al., FAST 2016) measured the same waste in container
  images: pulling is 76 % of start time and 6.4 % of the data is read.
- **Keep the environment, not the result.** `node_modules`, the clone and the
  build tools live in `~/.cache`; the bundle is always built anew. Gallaba et
  al. (TSE 2020) get their speed-up from cached environments and skipped steps;
  Ghaleb et al. (2026, 513 384 Travis builds) found real gains in a third of the
  projects and stale caches in 27 % of them. So a cache here is keyed by
  content: the VPS compares SHA-256 sums and checks every file before it builds.
- **Test what the change can break, first.** Name the filters of what you
  touched; the pre-push hook runs the related rest before `main`. Jin and
  Servant (2021) compare ten such techniques: skipping is cheap, a skipped
  failure is not, so the full related run stays in front of `main`.
- **Do independent steps at the same time.** Tests and build share nothing.
- **Fail before the upload.** Every check that can stop a release runs before
  the first byte leaves.

When a release gets slow, read the seconds in the log and fix the largest one.
Do not guess, and do not add a cache before there is a number.

The papers: [Slacker](https://www.usenix.org/conference/fast16/technical-sessions/presentation/harter),
[Gallaba et al.](https://rebels.cs.uwaterloo.ca/papers/tse2020_gallaba.pdf),
[Ghaleb et al.](https://arxiv.org/abs/2601.19146),
[Jin and Servant](https://arxiv.org/abs/2102.06666).

### Traps of the release

- **A fix that is not pushed does not exist.** The layout of the framed course
  chat was "lost" again and again: it sat in unpushed commits, and each publish
  of t27.ai took the older `t27-chat` its submodule names. Push `t27-chat` first,
  move the submodule in trinity to that commit, never edit `embed.html` in the
  pages repository by hand. `verify-site.sh` there now refuses such a publish.
- **Never hand a whole `/api/...` prefix to a new service in Caddy.** On
  2026-12-26 a rule for `/api/agent/*` cut the app off its chat and keys for
  eight minutes. Name the exact paths and check the neighbours afterwards.
- **`curl | grep -q` under `pipefail` lies:** `grep` leaves early, `curl` fails,
  and a good page counts as a bad one. Save the page, then grep it.
- **Never edit a shell script while it runs.** Bash reads it as it goes. Write a
  new file.
- **The pre-push hook needs modules** at the root and in `render`; without them
  every related test "fails". `ship-local.sh` installs them.
- The render server on the VPS is a build this repository does not know. It is
  not replaced; new routes go into `render/passport-server.ts` beside it.

---

**New tools of `/mcp` go into the gate.** The render server on the VPS is not
built from this repository, so a tool added to `render/src/agent/tools.ts` does
not reach production by itself. `render/src/onboarding/mcp-gate.ts` stands in
front of it (service `t27-passport`): it passes every call through and adds
`bot_walk`, `bot_read`, `tg_api` and `onboarding_map`. When the gate does not
answer, Caddy goes to the render server directly.

**A client bot's entrance is a row, not a page.** `specs/automation/welcome-doors.t27`
(vendored in `packages/vibee-atoms/src/spec/`) holds every entrance: its name,
focus, icon, promise and four lines. `/welcome/<door>`, the sign-in, the first
step of the road, the SOUL.md hint and the heat map read that row. To add a
client: a new row, its Russian text in `welcome-doors.ts`, a release. A bot opens
it by `https://app.t27.ai/welcome/<door>` or the start parameter `in_<door>`.

**Inside the client's own mini app** the same entrance is one file with nothing to
install: `player/public/door/<door>.html`, made by
`node scripts/build-door.mjs` (in `player`) from the same row. Copy it into the
client's app, link to it, never edit it there. Run the script again after a row
changes; `client-doors.test.ts` fails when the words differ.

**Test a bot after a release** with `bot_walk`: a list of `send`, `press` and
`expect` steps, run from your own connected Telegram account.

## 8. Where things live

| What                   | Where                                                        |
| ---------------------- | ------------------------------------------------------------ |
| Roles and visibility   | `apps/vibee-editor/render/src/hive/roles.ts`                 |
| Event journal          | `apps/vibee-editor/render/src/hive/journal.ts`               |
| The Queen's report     | `apps/vibee-editor/render/src/hive/queen-report.ts`          |
| The Queen's API client | `apps/vibee-editor/render/src/hive/queen-client.ts`          |
| The game tab           | `apps/vibee-editor/player/src/pages/Hive.tsx`, `lib/hive.ts` |
| Navigation (one list)  | `apps/vibee-editor/player/src/lib/primaryNavigation.ts`      |
| Dictionary             | `apps/vibee-editor/player/src/atoms/language.ts`             |
| Shell for daily work   | `bin/tri` (`tri hive`, `tri space`, `tri guards`)            |

---

## 8a. One design system: the T27 UI Kit (owner, 2026-12-27)

Every control of the app comes from the kit, and the look of the kit is written
in `.t27`. The page that shows it to people is https://t27.ai/#/uikit.

| What                                     | Where                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| The look: colours, sizes, states, motion | `apps/vibee-editor/packages/vibee-atoms/src/spec/kit-controls.t27`         |
| The stylesheet, written from it          | `apps/vibee-editor/player/src/components/Kit/controls.css` (never by hand) |
| The parts a screen places                | `apps/vibee-editor/player/src/components/Kit/controls.tsx`                 |
| Marks and headings of star particles     | `apps/vibee-editor/player/src/spec/kit-dust.t27`                           |
| What is not from the kit yet             | `scripts/spec/kit-census.t27`                                              |

- **A new screen places kit parts:** `KitButton`, `KitLink`, `KitAnchor`,
  `KitInput`, `KitSelect`, `KitArea`, `KitChips`, `KitCard`. A `<button>`,
  `<input>`, `<select>` or `<textarea>` of its own is refused by
  `tri kit --check`, which runs before every commit.
- **To change the look, change the spec:** edit `kit-controls.t27`, run
  `t27c gen-ts`, then `tri kit sheet`. A colour or a size written into a
  screen's own stylesheet is debt.
- **Marks of the census.** `kit`: nothing drawn by hand. `dogfood`: the file
  takes the kit and still draws something beside it. `refactor`: it takes
  nothing from the kit. `unreached`: no page leads to it. That is not "delete":
  the render opens files of its own. Look, then ask the owner.
- **The number only goes down.** After moving a file run `tri kit --write` and
  commit the smaller list.
- **What still has to be TypeScript.** `t27c` writes constants, rules (WASM) and
  text such as a stylesheet. It has no output for React markup or browser calls,
  so a screen's `.tsx` stays, and holds no colour, size, number or rule.
- **The page of the kit takes it from here.** `scripts/kit-export.mjs` hands the
  look, the marks and the headings to `gHashTag/trinity`
  (`apps/website/scripts/uikit-app-from-spec.mjs --from THIS_REPOSITORY`). Change
  the spec here first; the copies there are never edited.
- **"Looks the same" is measured:** open both versions and compare the boxes and
  styles of every element, on a phone and on a desktop.

---

## 9. Open epics

- #2131 — Onboarding through GitHub: a fork of t27 and a scan of the repo
- #2132 — The hive journal: the bot's money still does not reach it
- #2133 — Release readiness: what the switched-off gates were hiding
- #2134 — The game tab: remaining views, iOS, and the score
- #2135 — The Queen plans with the owner and work flows through her

## New functionality is written in .t27 only

**Owner, 2026-10-11:** new functionality is added on `t27c` / `t27b`, and the
outdated logic that lives outside `.t27` is abandoned, not extended.

1. **Spec first, `.t27` only.** A new rule, number, threshold, limit, price,
   access decision or order of steps is written as a `.t27` spec and executed
   by `t27c` / `t27b`. It is not written in TypeScript, Rust, Python or
   hand-written Zig.
2. **Existing logic outside `.t27` is legacy.** It is not extended. When it is
   touched for a fix, the rule moves into a spec first and the host keeps only
   plumbing.
3. **Plumbing may stay in the host language**: transport, HTTP, database
   drivers, rendering, wiring. Plumbing never decides a rule. A host function
   that only looks like a rule is a defect, not plumbing.
4. **Concurrency uses the actor model of `specs/queen/actors.t27`** (pids,
   mailboxes, links, monitors, supervisors), not hand-written threads or
   queues.
5. **A claim that `t27b` can host a runtime is verified by running it.** Where
   it cannot yet, the existing host stays as a thin transitional host and the
   gap is recorded as an issue, not hidden.

## 10. The working loop of every agent (V3, owner, 2026-12-27)

`/goal -> decompose -> delegate -> execute -> evidence -> verify -> weakness scan -> Pareto -> retro -> rule -> next /goal`

**Economy first.** Take the first that works: an artifact that exists, a local
tool, a free model of the ladder (AUTO), a smaller scope, waiting. Paid capacity
only with the owner's yes. A model at its limit means WAITING_RATE_LIMIT, not
another lane.

**One shot.** A task is handed over whole, so that it can be done without a
question back:

```
ISSUE / GOAL (one sentence) / SCOPE (paths) / INPUT / OUTPUT / ACCEPTANCE (checks)
```

**One agent, one worktree, one set of write paths.** Say in the issue who you
are, which paths you write and what is done. Two writers on one path: stop
changing it and hand it to the owner of the milestone.

**Done means an artifact and a check of it**: a commit, a test output, a
screenshot for UI. A plan, a command that ran and a claim of success are not done.

**Self-criticism.** After a task, a block or a repeated failure, write five
lines: what worked, what failed, the root cause, the rule, how it will be
checked. A rule is stored when the pattern came twice, really blocked the work,
or the owner asked. It has a trigger, an action, evidence and a review date.

**Needs the owner every time:** posting, messages to people, money, deleting,
keys and `.env`, opening a closed feature. A finished task is released without
asking (7a).

**Report:** STATUS, ARTIFACT, TESTS, BLOCKERS, NEXT_STEP. Nothing else.

### GODMODE: the app carries a goal by itself

`/chat` -> TRI -> GODMODE, admins only. `render/src/crew/runs.ts` walks the table
of `specs/automation/agent-run.t27`: TRI hands out up to three tasks side by
side (hands: Hermes, DSH; heads without tools: researcher, critic, writer), a
judge looks at the evidence, the table says what comes next. A run leaves one
lesson; the owner's press makes it a rule for every later run. Up to 12 steps, 3 tries of a silent
agent, 45 minutes. A gated action ends in "waiting" and goes on after the
owner's answer. The agents have a shell on the server and the gates are asked of
them in words, not enforced by a sandbox: give it goals you would give a person
with root.

### GODMODE outside of the app: one gives and accepts, the crew works

Owner, 2026-12-28 (translated): "you only put tasks by MCP and control the
acceptance". The desk is `packages/t27-crew` (`tri crew`), the law is
`specs/crew-desk.t27`, the invariants are `specs/godmode-invariants.t27`.

`desk_goal -> desk_plan -> desk_wait -> desk_diff -> desk_accept | desk_reject`

| Level     | Without asking anybody                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| agent     | read, write in an own folder, run the checks, try again (3 times)                                                                           |
| conductor | give a task, accept or reject, ask for a second check, stop the crew                                                                        |
| owner     | publish, messages, money, delete, access and keys, deploy, merge into `main`, start the crew after a stop, make a rule: each time, no grant |

**Eleven invariants, one test each** (`test/godmode.test.mjs`; a name without a
test is red): INV-01 nobody accepts his own work; 02 every change carries a
trace; 03 a gated action waits for the owner; 04 a key is written nowhere; 05 a
paid agent gets no task; 06 three at once, one loop; 07 no way to deploy or
push; 08 the conductor cannot write or run; 09 accepted work that fails later is
taken back; 10 one command stops all, the owner starts again; 11 no evidence, no
acceptance.

- **Free models see public code only.** Their makers may keep what they are
  sent. This repository is private: its tasks do not go to them. t27 is public.
- Agents and checks run in a box (`src/box.mjs`): no home, no keys, no git.
- No key is needed: the desk speaks over stdio on this machine. A key of
  `/agents/connect` opens the whole account of a person; never use it for this.
- A conductor who cannot write by settings, not by words:
  `claude --settings packages/t27-crew/conductor.settings.json`.

### Rules paid for on 2026-12-27

| Trigger                                   | Do                                                                                                   | Seen                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------ |
| A list opens from a row of chips          | No `overflow` on the row: iOS cuts the list and the press "does nothing"                             | `Studio.css`                         |
| A component joins a shared one (the rail) | Run the tests of the shared one: no router, no data                                                  | `RoomList.tsx`, two refused releases |
| A username opens something                | Believe it only from a signature on the very request; a session plus an unsigned launch is a forgery | `rooms.ts` `meOf`                    |
| A new reader of a sign-in header          | It joins the list in `game-token-scope.test.ts` or uses `verifiedTelegramId`                         | refused push to `main`               |
| A setting "disappeared"                   | Compare the names in `.env` with its `.bak-*` files before asking the owner                          | `TELEGRAM_API_ID`                    |
| Fly.io, Railway                           | Both are gone. Production is the VPS and `https://app.t27.ai`                                        | owner, 2026-12-27                    |
| The look of a control                     | Open https://t27.ai/uikit first: metal pill, chosen tab in a metal edge, matte bubbles               | `controls.css`                       |
| Rooms of teams                            | `team-rooms.t27` is the law of who sees what; its tests need `ROOMS_DB` (an empty Postgres)          | `rooms.test.ts`                      |
| A setting on the VPS, a failed service    | `tri vps` first: lost names, failed units, complaints of the day, read only                          | `bin/helpers/vps.sh`                 |

### What the service beside the render holds (2026-12-27)

`render/passport-server.ts` is one process (port 8095). Every door below is in `deploy/t27-services/{caddy-add.py,install.sh}` and in the list of `bin/helpers/ship-local.sh`: a new door is added in all three.

| Door                       | Law                 | Code                                                     | What it does                                                                                                     |
| -------------------------- | ------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/api/files`               | `file-shelf.t27`    | `src/files/shelf.ts`                                     | files up to 200 MB on our own disk; MCP tools `file_link`, `file_from_url`, `file_put`, `files_list`             |
| `/api/invite`, `/i/<code>` | `invite-links.t27`  | `src/invite/invite.ts`                                   | whose link brought whom and who paid; the page `/invite` draws the QR and the 9:16 story                         |
| `/api/voiceover`           | `voice-over.t27`    | `src/voiceover/voiceover.ts`, `voice-gate.py`, `film.py` | the owner's voice over his film, only with a live consent of the kind `voiceover`                                |
| `/api/replies`             | `reply-desk.t27`    | `src/replies/`                                           | an answer and a presentation for whoever waits; sent only by a press                                             |
| `/api/promo`               | `promo-factory.t27` | `src/promo/`                                             | posts and stories by a plan                                                                                      |
| `/api/crew`                | `agent-run.t27`     | `src/crew/`, `crew-gate.py`                              | DSH in a box (`t27crew`), Hermes still outside it (issue 4222); their own law is `deploy/t27-services/AGENTS.md` |

- Look for the folder before making one: `src/voice/` and `src/voiceover/` are two different things, and an overwritten module was caught only by `git diff --stat`.
- `player/index.html` and `gift.html` are not formatted by prettier: tests read them as text.
- Keys are given by the owner with `~/Downloads/T27-keys.command`; they go to `/opt/t27-keys/.env` on the server and never into a chat.
- Our voice is Qwen3-TTS 0.6B on the VPS, bfloat16 (float32 did not fit into 4.5 GB). It sleeps when unused; a second of speech takes 13 to 20 seconds.
