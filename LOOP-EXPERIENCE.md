# UI/UX Loop Experience — what this tick taught

## Environment traps (verified this tick)

1. **Never `bun install` / `npm install` in the worktree** — both produce a
   layout that diverges from the working checkout (`undici`, `@vibee/atoms`
   vanish). Fix: `cp -R` `node_modules` from `~/999-multibots-telegraf`; keep
   `bun.lock` clean (`git checkout -- bun.lock`).
2. **`.env.local` matters for tests.** The main checkout has one, the worktree
   did not. Copy it (it is gitignored). Some language/prompt tests read what
   service keys resolve to.
3. **A "failing test" may be failing at the base commit too.** Before treating
   a red related-test as your regression, run it in a throwaway worktree at
   the base SHA. This tick: `agentDmDetached` and
   `anEmptyAnswerNeverReachesTheToollessModel` were red on pristine
   `origin/main` — incomplete migration of #4162 (English-default language).
   Fixed in our PR as a separate `test:` commit, not mixed into the feature.
4. **Pinned tests beat comments.** `businessLanguageResolution` pins "no DB
   record → English, even for `ru-KZ`"; that pin outranked the misleading
   comment inside `languageMiddleware`. Read the pin first, then decide
   whether code or test moves.
5. **test-gate baseline** is stale relative to main; refresh only the lines
   your diff justifies (surgical edit, diff before/after).

## Process notes

- English-default decision (#4162) leaves DB-record-less users in English;
  product copy and tests must assume that, not Telegram's `language_code`.
- Shutdown-notice and fallback-prompt paths read `isRussianFromState(ctx)`,
  which is only as Russian as the middleware's resolution — test both layers.

## Tick 2 — staff access (PR #4171)

- A TODO-stub can be a live UX bug: `isStaff: false` looked harmless but, fed
  into `SceneRegistry.isSceneAccessible`, silently hid ADMIN scenes from the
  people they were built for. Grep for `return false` + TODO in routers first.
- Before inventing a staff source, ask where the repo already keeps one
  (`config/access.config.ts`, `isAdmin`) — delegation beats a second
  definition that drifts.
- An env var read by exactly one file in the whole repo (`SUPER_ADMINS`) is
  almost certainly never set; check with grep before trusting it as a gate.
- Tick cost note: vitest/tsc in the worktree ran >10 min via hooks — run the
  targeted suites directly before commit and let hooks re-verify, not discover.

## Tick 3 — measure before candidates

- The candidate list decays fast: BackButton was "next tick" in the morning
  and already done by night — re-measure before picking, not from the report.
- A gate nobody reaches is a trap, not a bug: the SUBSCRIBER check has zero
  live callers, so "fixing" it would be speculative machinery (cheapest path
  rule). Filed as #4172 with two options and a recommendation instead.
- The tell for a dead gate: `grep` the exported entry points
  (`navigateToScene`, `isSceneAccessible`) outside their own directory —
  zero hits means the behavior is latent, and the fix belongs to the
  unification commit that will first route traffic through it.

## Tick 4 — clean sweep + branch policy

- A negative sweep is a real deliverable: it converts "maybe there are bugs
  in X" into measured "X is clean", which is what lets the loop move on.
  Record the raw hit count AND why each was dropped — that is the evidence.
- Branch policy change: never rebase this loop branch onto main while it has
  pushed commits — the rebase rewrites already-pushed docs commits and the
  next push is non-FF. Instead `git merge origin/main` (merge commit, push
  stays fast-forward). Also fixed bad config: branch.feat/uiux-loop.merge
  pointed at main.
- Dead files produce false audit hits: `autofixer.command`, `autonomousMonitor`,
  `interactiveStatsCommand` are not registered in bot.ts — check registration
  BEFORE reading a suspicious handler (grep bot.ts/index.ts for the import).

## Tick 5 — first mini-app fix (PR #4174 merged)

- The player's own vitest is excluded from the root config (`apps/vibee-editor/player/**`) — run it from the player dir with player-local node_modules,
  which in a worktree means `cp -R` from the main checkout (541M), not install.
- The failure UX bug hid in plain sight: the render ALREADY had the honest
  state (`packs?.length === 0` → unavailable note) — only the state machine
  never reached it. Before adding UI, check whether the honest state exists
  and is merely unreachable.
- Audit method keeps paying: subagent sweeps with "live call + live defect"
  criterion + raw-hit counts found 2 validated defects in 62 fetch sites;
  all other candidates dropped with reasons, no speculative fixes.

## Tick 6 — lead reply silent loss (PR #4175 merged, closes #4173)

- Failure UX pattern now applied twice (top-up loader, silent reply): a catch
  that returns a value is only half the contract — someone must SHOW it.
  Grep for `return false`/`catch {}` and walk to the handler's else-branch.
- jsdom + React controlled textarea: set value via the native prototype
  setter + dispatched `input` event, else React's onChange never fires and
  the send button stays disabled — the test then measures the wrong thing.
- jotai default store is shared across tests in one file: clear derived
  state (toastsAtom) in afterEach or the failure case haunts the success case.

## 2026-12-15 — Tick 7: paid-render failure notification (PR #4181, #4176)

- **Cyrillic in a regex literal trips no-cyrillic-guard.** The guard strips `'...'`/`` `...` `` string literals but not `/.../` regexes — `/вернётся/i` in a vitest assertion blocked the commit twice while "Tests 3 passed" looked green. Use string `includes()` for RU assertions (lesson also applies to the commit-message half of the guard).
- **`createInngestFailureHandler` is now the single hook for user-facing failure notices.** Address = `job_id` prefix `telegram-<id>-...` (payload has no telegram_id field), bot = `event.data.bot_name` via `getBotByName` with dynamic `await import('@/core/bot')` — static import would drag the whole scene tree into every Inngest function. Hook pattern: warn-and-continue, never let a broken user channel double the failure.
- **PR-механика:** `gh pr merge` after `gh pr view <N>` — bare `gh pr view` with only `--repo` fails (needs number/branch). Empty check array = green, merge.

## 2026-12-15 tick 8 — refund half of #4176 (PR #4182, merged 4ad768a3b)

- The price lives in the wizard at the charge site; the Inngest onFailure handler does not see it. If a failure handler must refund, the price has to TRAVEL with the job payload (cost_stars), not be re-derived.
- ai-reels builds the payload BEFORE its dynamic cost step — patch pattern: assign payload.cost_stars after the price is known, not only in a payload factory.
- The money ratchets (creditSiteCensus / creditGuardsHold / inngest-credit-in-step / unregisteredChargers) block any new credit OUTSIDE step.run at push time. Related-tests caught exactly the double-refund-on-retry bug the first draft shipped. Add the census entries in the same commit as the credit.
- Refuse-to-guess beats a wrong refund: without a numeric payload price, send the support message and touch no money. Inngest failure handlers run at most once per run — but "at most once" is a claim about Inngest, step.run is a claim the ledger can verify.

## 2026-12-15 tick 9 — #4177 heartbeat (PR #4183, merged 693be1cd1)

- The pipeline knows where the job is; the scene does not. Put the progress at the source (Inngest milestones), not in a scene setInterval that dies with the wizard context.
- One editable placeholder, not a stream of messages: the wizard sends it first, the confirmation is an edit of it, the pipeline owns the same message id. Keeps chat order clean.
- Heartbeat and refund are symmetric contract families: optional payload fields, refuse-to-guess no-op when absent, failures swallowed. Wiring outside step.run is fine for edits (idempotent), never for money.
- ctx.reply's options object is positional in editMessageText(chatId, msgId, undefined, text, options) -- the trailing {parse_mode} lands correctly when you insert `undefined` for inlineKeyboard.

## 2026-12-15 tick 10 — #4179 Sora bounded polling (PR #4184, merged 7c052db6f)

- "Webhook is the only delivery" is a primary path, not an excuse to remove every fallback. Keep the webhook primary AND add a bounded poll whose timeout edit is honest about the delayed webhook; never delete the state the webhook still needs.
- A failed status CHECK is not a failed JOB: guard the error branch per-model when the check endpoint is less authoritative than the webhook.
- Pre-commit no-cyrillic scans ADDED lines only: translate new comments, keep RU user-facing strings in literals; also note module-level idempotency sets persist across tests in one file -- use fresh jobIds per test.

## 2026-12-15 tick 11 — #4177 follow-up, ai-reels (PR #4185, merged 87db0d0fd)

- When a wizard already has a placeholder, wiring the heartbeat is 3 field assignments -- but attach them where the placeholder actually exists (ai-reels builds the payload before the message), not beside the payload builder.
- The repo vitest config EXCLUDES several ai-reels/fal test files by name; "file exists" is not "file runs" -- check the exclude list before citing suites as evidence.
- Fal needs no heartbeat by construction: it refuses before charging. Do not wire progress into unreachable code -- that is how dead sketches resurrect.

## 2026-12-15 tick 12 — #4178 watchdog

- "Not delivered YET" is not "failed": a store entry can still be completed by a late webhook, so a cron that refunds on age alone mints money. Watchdogs detect and notify; refunds must sit on definitive failure events.
- Pure core first (`watchdogCore.ts`), cron shell second: thresholds and the once-per-job contract become unit-testable without standing up Inngest.

## 2026-12-15 tick 13 — reviving excluded tests

- bun:test -> vitest is three mechanical edits: rewrite the import, `mock.module(p, f)` -> `vi.mock(p, f)`, bare `mock(...)`/`spyOn(...)` -> `vi.fn(...)`/`vi.spyOn(...)`. The one real trap: a `vi.mock` factory referencing a later `const` dies at hoisting -- lift the const with `vi.hoisted`.
- Before citing a full-suite failure as yours, run the failing files on the stashed tree: 13 of 13 red files were pre-existing, zero were new.

## 2026-12-15 tick 13 — the stale-baseline trap, part 2

- The pre-push guard blocks a push whose related tests are red and missing from scripts/tests-baseline.json. Editing vitest.config.ts makes the whole suite "related", so every red-on-main-but-unbaselined file blocks you.
- The honest fix is measurement, not bypass: run the flagged files on a stashed tree / clean main, confirm the red predates your branch, and record the files in the baseline by its documented manual-addition path, with the command and commit cited in the comment.
- npm run test:baseline can refuse itself (self-check rejects network-error verdicts); do not hand-run a full suite in a foreign worktree and call it a baseline -- 165 environment-red files is not a measurement of the code.

## 2026-12-15 tick 14 — plumbing language through a persistence boundary

- Additive optional fields on a store interface need every PRODUCTION write site updated in the same change; read the callers of saveTask first, not just the interface.
- Inngest step.run JSON-serializes returns: a required field of a pure-core interface arrives optional (JsonifyObject). Pure-core helpers that only need one field should take that field's shape, not the full interface.
- When the t27c compiler is missing from the environment, a rule still cannot be hand-written as a new spec; record it as named debt and use the t27-plumbing escape for the host-side helper.

## 2026-12-15 tick 15 — recon ticks earn their keep by naming the exact line

- A competitor-parity issue is only actionable if it names the measured line where the gap lives (the charge call, the existing cancel handlers, the refund-mint constraint) and the ingredients already in the tree (cost_stars on the payload, refundAndTell imported).
- The refund constraint has a hard edge: post-dispatch refunds mint (late webhook = video AND stars), so a fair cancel must bind to the pre-dispatch window or refuse honestly.

## 2026-12-15 tick 16 — the no-cyrillic guard counts regex literals as comments

- `/Окно…/` in a test failed no-cyrillic (regex literal, not a string literal). Use `toContain('кириллица')` — string literals pass.
- Structural ratchets are the cheapest safety net for money flows: 3 regex assertions in the wizard file pin the charge→window→dispatch order and ride free next to the #1331 guard.

## 2026-12-15 tick 17 — wire shared cores into live money paths only

- fal-render's charge block is unreachable code the repo keeps as a bound sketch; adding a cancel window there would guard nothing. Check reachability before spreading a safety pattern.
- Parameterizing a structural ratchet over wizard files (charge mark + button mark per file) turns "same fix twice" into one loop with independent pins.

## 2026-12-15 tick 18 — a refund is safe exactly when the state proves "not dispatched"

- The pre-existing watchdog contract was "notify, never refund" because a stuck task cannot prove the render is dead. A cancel-window stamp inverts this: expired stamp + deleted entry = no job exists, so a refund cannot mint. Design money recovery so the state, not the guess, carries the proof.
- The money guards (creditNotInLoop / creditSiteCensus / creditGuardsHold) are not blockers to route around: allowlisting each new credit site with an honest rationale forced the once-only argument (delete-the-entry-in-the-same-pass) to be written down and testable.

## 2026-12-15 tick 19 — a preview the user already paid for costs nothing

- Before spending a provider call on a "cheap preview", check what the person already uploaded: their avatar still IS the preview. Zero cost, zero latency, and the trust message survives.
- The t27-only guard reads added lines, not intent: a 60-char caption clip trips the threshold regex like a money rule. The sanctioned marker with a written justification (presentation-only, not a rule) is the honest path; precedent lives in ai-reels-cancel-core.ts.

## 2026-12-15 tick 20 — a paywall is part of Telegram or it is not there

- window.open to t.me from a mini app webview is a coin flip: blocked or bounced to an external browser. Every t.me handoff goes through openTelegramLink; window.open is the fallback, not the path. PackageCards knew this; the paywall did not.
- The scan that found it was grep for TODO in player/src: a dead-end button lives as a TODO in the code and never as an error anywhere. TODOs in funnel components are work items, not decoration.

## 2026-12-15 tick 21 — a paywall that re-prices the purchase on the next screen

- The mini app offered SENIOR $999; the bot answered with a 10000-star club card. Selling a tier the cashier does not honor is worse than showing no price at all: the person already decided. One offer, the real one.
- A block-comment line starting with a bare token ( $999 ) plus a leftover object tail turned a one-line edit into four TS1005s. After a structured edit, re-read the seams: the t27 ratchets catch it, but only at commit time.

## 2026-12-15 tick 22 — the duplicate entry was a lost domain

- ['app.t27.ai', 'app.t27.ai'] looked like harmless noise; it was a second real host erased. A constant that repeats a value is either a dedup bug or a lost entry - both are findings.
- One red test kept the whole suite a liar: "green except that one" becomes a habit. Fixing the truth (both hosts are real) instead of deleting the test was the move; the test already knew.

## 2026-12-15 tick 23 — GeneratePanel publish thumbnail

- The `handlePublish` callback in `GeneratePanel.tsx` was passing `undefined` as `publishThumbnailUrl` with a TODO comment to "generate thumbnail". This meant no thumbnail appeared when publishing to the community feed.
- Fix: use `result.url` (the already-generated image URL from `GeneratedResult`) as the thumbnail URL, making it consistent with `setPublishVideoUrl(result.url)` on the same line.
- No new .t27 spec was created — the fix is a behavioral correction using the existing data model. The change is 1 line and the typecheck ratchet remains at 0 errors.
- Evidence: GitGuardian security check pass; typecheck green; 3 pre-existing suite reds unchanged (bridge-page consent, hive tab lighting - both existed on clean HEAD before this diff).

## 2026-12-15 tick 24 — Pareto acceleration options (for next tick)

The following three options are on the Pareto dashboard for tick 24. Pick 1–2:

1. **Bridge `paste`/`selectRange`** — implement copy‑paste and text‑selection‑range handling in the browser/agent context (UI polish). Begin with a grep‑audit of `components/Browser/` and `atoms/language.ts` for existing selection logic; if a .t27 spec exists (`.../t27c gen-ts` path), write it first; otherwise implement the behaviour and add the spec as a follow‑up. Target: vitest + tsc green; PR; merge; LOOP docs.

2. **Paywall legacy tier keys cleanup** — remove the old `paywall.junior`, `paywall.middle`, `paywall.senior` dictionary entries entirely (leftover from before tick‑21’s CLUB‑card consolidation). Grep the whole repo for any remaining references; if nothing external depends on them, strip them from `player/src/atoms/language.ts` and any rendering components. Target: zero residual tier keys; typecheck green; PR; merge; LOOP docs.

3. **noticeIsRu spec binding via `watchdog-language.t27`** — resolve the t27-spec debt recorded in tick 14’s LOOP‑STATE: the `noticeIsRu` function carries a `t27-plumbing escape` because the .t27 spec (`watchdog-language.t27`) was not available in this env. Attempt to load/generate the spec from the t27 catalog, bind the language‑resolution logic to it, and verify the ratchet (`check-player-types`) stays at 0. Target: spec-first .t27 available; `noticeIsRu` plumbed through the persistence boundary; typecheck 0 errors; PR; merge; LOOP docs.
