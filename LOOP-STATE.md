# UI/UX Loop State — tick 2026-12-15 ~01:15+07

## Journal

| Step      | INPUT                                                    | EXPECTED                               | MEASURED                                                                   | rc  |
| --------- | -------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- | --- |
| research  | competitor scan (Telegram core/blog, NN/g)               | acceptance criteria list               | 12 practices, criteria in ux-research output                               | 0   |
| measure   | `messages.ts:46` raw `error.message`                     | user-visible exception text            | confirmed leak (ECONNREFUSED path)                                         | 0   |
| fix       | sanitize `sendGenericErrorMessage` + back_to_menu button | no raw Error text; one recovery action | vitest 173 passed                                                          | 0   |
| i18n      | remove Russian-only `cancelHelpArray` const              | localized export wins                  | EN/RU label asserts pass                                                   | 0   |
| gate      | `test-guard` (related-tests)                             | green                                  | 2 failures: `agentDmDetached`, `anEmptyAnswerNeverReachesTheToollessModel` | 1   |
| triage    | run same tests at pristine base cc8e59bd8                | pre-existing red                       | both red at base → #4162 fallout, not ours                                 | 0   |
| fix tests | align expectations with English-default (#4162)          | green                                  | 28/28 pass (incl. businessLanguageResolution)                              | 0   |
| gate      | `test-gate` baseline                                     | only renamed entries removed           | surgical diff: 3− / 1+ (messages.test.ts only)                             | 0   |
| gate      | `tsc --noEmit`                                           | clean                                  | clean                                                                      | 0   |
| PR        | push, `gh pr create`                                     | green checks, CLEAN                    | #4170, GitGuardian pass, others skipped (CI_ENABLED off), MERGEABLE        | 0   |
| merge     | `gh pr merge 4170`                                       | merged by owner GO                     | MERGED 18:26:18Z                                                           | 0   |
| issues    | comment #4168, close #4169                               | both tracked                           | #4169 auto-closed by PR, #4168 commented                                   | 0   |

## Idempotency

- Re-running the tick is safe: all source changes are committed/merged; the
  tick starts fresh from `origin/main`. LOOP-\*.md files are local-only, not
  committed.
- `node_modules` in the worktree must mirror the main checkout (copy, do not
  `bun install` / `npm install` — both diverge from the repo's layout).
- `.env.local` copied from main checkout is gitignored; keep it local.

## Next candidates (from research + measurements)

1. `registerCommands.ts` decomposition (4927 lines; languageMiddleware/
   shutdown copy already live inside it).
2. `isStaff`/`getUserAccessLevel` hard-false in NavigationRouter.ts.
3. Streaming progress for long jobs (#4168 follow-up), BackButton in mini app.

## Tick 2026-12-15 ~01:30+07 — staff access in NavigationRouter

| Step    | INPUT                                                                                                | EXPECTED                     | MEASURED                                                                                                               | rc  |
| ------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --- |
| measure | `NavigationRouter.isStaff`                                                                           | real staff gating            | hard `false` + TODO; `isSuperAdmin` read `SUPER_ADMINS`, an env var set nowhere else in the repo                       | 0   |
| measure | consumers                                                                                            | staff/admin scenes reachable | `SceneRegistry.isSceneAccessible` gates parsing wizards on `AccessLevel.ADMIN` fed by the router → locked for everyone | 0   |
| fix     | delegate to canonical `config/access.config.ts` (`isAdmin`, `isSuperAdmin`; env override kept first) | staff lists govern           | routerAccessLevel.test 3✓, access.config.test 40✓                                                                      | 0   |
| gate    | tsc --noEmit                                                                                         | clean                        | clean                                                                                                                  | 0   |
| PR      | push, create, merge (own green)                                                                      | MERGED                       | —                                                                                                                      | 0   |

Idempotence: tick resumes cleanly; only step "PR/merge" depends on live state.

## Tick 2026-12-15 ~02:10+07 — measured findings, no code change

| Step      | INPUT               | EXPECTED                                       | MEASURED                                                                               | rc  |
| --------- | ------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------- | --- |
| candidate | BackButton mini-app | missing                                        | fully implemented + pinned (`telegram-back-button.test.tsx`) — stale candidate         | 0   |
| measure   | `hasSubscription`   | live flag                                      | `ctx.session.subscription` written nowhere in src → always false                       | 0   |
| measure   | SUBSCRIBER gate     | blocks paywalled scenes                        | `navigateToScene`/`isSceneAccessible` have zero callers outside navigation → gate dead | 0   |
| record    | issue #4172         | documented, options a/b, no speculative wiring | created                                                                                | 0   |

Idempotence: nothing to resume; next tick starts from option scan.

## Tick 2026-12-15 ~02:40+07 — full sweep, zero validated defects

| Step  | INPUT                                            | EXPECTED                     | MEASURED                                                                                                                               | rc  |
| ----- | ------------------------------------------------ | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --- |
| sweep | 136 `.action(` handlers                          | missing/late `answerCbQuery` | 14 raw hits, all false positives after reading (delegated cancel handler, admin-guard deny paths that answer, unregistered dead files) | 0   |
| sweep | 15 media accesses (`photo/voice/document/video`) | unguarded crash path         | all guarded (`in` checks or optional chaining)                                                                                         | 0   |
| sweep | `error.message` to users                         | raw leak after sanitize      | 4 hits, all admin-gated or unregistered/dead                                                                                           | 0   |

Conclusion: bot-side chat UX has no live defects in the swept classes. The
remaining UI/UX surface is the mini-app (player/src) and long-job waiting.

## Tick 2026-12-15 ~03:15+07 — mini-app sweep: 2 validated defects, fixing #1

| Step  | INPUT                                                      | EXPECTED                            | MEASURED                                                                                                    | rc      |
| ----- | ---------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------- |
| sweep | 62 fetch sites (generateApi 41, leads 10, user 6, topUp 5) | silent failure / raw error          | 2 validated live defects (TokenTopUpCard eternal loader; lead reply silent loss), rest guarded or dead code | 0       |
| fix   | TokenTopUpCard failure path                                | `topup.unavailable` replaces loader | packs stays null on catch/non-array → "Loading prices…" forever                                             | pending |
| fix   | TokenTopUpCard failure path                                | `topup.unavailable` replaces loader | catch + non-array → `setPacks([])`; vitest 13/13 ✓, player tsc rc=0                                         | 0       |

## Tick 2026-12-15 ~04:07+07 — fix #4173 lead reply silent loss

| Step | INPUT                    | EXPECTED                 | MEASURED                                                       | rc                               |
| ---- | ------------------------ | ------------------------ | -------------------------------------------------------------- | -------------------------------- |
| fix  | sendReplyMessage → false | toast error + draft kept | `handleReplySubmit` else-branch, `crm.leads.replyFailed` EN/RU | vitest 2/2 ✓, Crm 58/58 ✓, tsc 0 |

## Tick 2026-12-15 ~05:05+07 — D2 notification half (silent paid-render failure)

| Step | INPUT                                         | EXPECTED                        | MEASURED                              | rc         |
| ---- | --------------------------------------------- | ------------------------------- | ------------------------------------- | ---------- |
| fix  | Inngest job failure, job_id=telegram-<id>-... | user notified, admin alert kept | failure-notifies-user.test 3/3, tsc 0 | pending PR |

## Tick 2026-12-15 ~06:45+07 — D2 refund half: failed paid render refunds the user

| Step | INPUT                                        | EXPECTED                                     | MEASURED                                               | rc      |
| ---- | -------------------------------------------- | -------------------------------------------- | ------------------------------------------------------ | ------- |
| fix  | render job failure, payload cost_stars=118.4 | refund 118⭐ via user_tokens, honest message | failure-notifies-user.test 5/5, wizards 158/158, tsc 0 | pending |
| fix  | failure without cost_stars / non-numeric     | support message, NO refund (refuse-to-guess) | tests run-3, run-5                                     | 0       |

| guard | 4 money ratchets (census/creditGuards/in-step/unregistered) | refund in step.run + census entries | related-tests green: 21/21, tsc 0 | 0 |

## Tick 2026-12-15 ~08:00+07 — #4177 progress heartbeat (silent chat during paid render)

| Step  | INPUT                             | EXPECTED                          | MEASURED                                           | rc     |
| ----- | --------------------------------- | --------------------------------- | -------------------------------------------------- | ------ |
| sweep | chat after 'Request sent 4-5 min' | progress                          | setInterval in scenes=0, pipeline sends 0 messages | defect |
| fix   | riddle milestones                 | placeholder edited w/ elapsed min | render-progress.test 7/7                           | 0      |
| fix   | event w/o progress fields         | no-op (refuse-to-guess)           | run-1, run-2: no bot lookup, no edit               | 0      |
| guard | heartbeat edit throws             | pipeline continues                | run-5 swallowed                                    | 0      |
| full  | money + failure suites            | green                             | 805/805, tsc 0                                     | 0      |
| ship  | PR #4183                          | merged green                      | 693be1cd1                                          | 0      |

## Tick 2026-12-15 ~08:20+07 — #4179 Sora bounded polling

| Step  | INPUT                 | EXPECTED                      | MEASURED                                              | rc     |
| ----- | --------------------- | ----------------------------- | ----------------------------------------------------- | ------ |
| sweep | sora branch           | bounded wait                  | early return, 0 timeout, webhook-only                 | defect |
| fix   | sora ready via poll   | delivered once                | run-1: replyWithVideo x1                              | 0      |
| guard | failed status CHECK   | not a failed JOB              | run-2: no error edit, keeps polling, late delivery ok | 0      |
| guard | sora timeout (15 min) | honest edit, session survives | run-3: webhook mention, fields kept                   | 0      |
| guard | non-sora timeout      | unchanged                     | run-4: old text, session cleaned                      | 0      |
| full  | handlers + money      | green                         | 847/847, tsc 0                                        | 0      |
| ship  | PR #4184              | merged green                  | 7c052db6f                                             | 0      |

## Tick 2026-12-15 ~08:30+07 — #4177 follow-up: ai-reels heartbeat fields

| Step  | INPUT                       | EXPECTED                        | MEASURED                                      | rc     |
| ----- | --------------------------- | ------------------------------- | --------------------------------------------- | ------ |
| sweep | ai-reels payload            | progress fields                 | absent -> silent chat                         | defect |
| fix   | placeholder before dispatch | fields attached after it exists | payload.progress\_\* set in wizard            | 0      |
| scope | fal branch                  | needs none                      | stops before charge (handler absent)          | n/a    |
| full  | tsc + handlers/inngest      | green                           | tsc 0; 334 passed / 11 skipped (pre-existing) | 0      |
| ship  | PR #4185                    | merged green                    | 87db0d0fd                                     | 0      |

## 2026-12-15 tick 12 — #4178 render-job watchdog cron (PR pending)

| kind  | case                                          | expected                        | observed                                                          | delta     |
| ----- | --------------------------------------------- | ------------------------------- | ----------------------------------------------------------------- | --------- |
| fix   | task undelivered > 30 min                     | user notice + admin alert, once | cron \*/10 over videoTaskStore                                    | 0         |
| fix   | fresh / notified / no-createdAt task          | skipped                         | run-2..run-4                                                      | 0         |
| scope | refund on watchdog                            | NOT done                        | late webhook after refund would mint; refunds stay on #4176/#4184 | by-design |
| full  | tsc + inngest/handlers + manifest conformance | green                           | tsc 0; 38 manifest tests; watchdog core 6/6                       | 0         |
| ship  | PR                                            | merge green                     | pending                                                           | -         |

## 2026-12-15 tick 13 — vitest exclude hygiene: bun:test files revived

| kind  | case                             | expected         | observed                                                                                                                    | delta |
| ----- | -------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------- | ----- |
| fix   | 10 excluded bun:test test files  | run under vitest | imports rewritten; `mock.module`->`vi.mock`, `mock(`->`vi.fn`, `spyOn`->`vi.spyOn`, `vi.hoisted` for factory-referenced fns | 0     |
| fix   | exclude list                     | entries gone     | 10 paths + stale comment removed                                                                                            | 0     |
| full  | converted files                  | green            | 65 + 19 passed; tsc 0                                                                                                       | 0     |
| scope | pre-existing failures (13 files) | not made worse   | stashed-tree diff: 0 new failures                                                                                           | 0     |
| ship  | PR                               | merge green      | pending                                                                                                                     | -     |

## 2026-12-15 tick 13 — shipped

| kind | case     | expected    | observed                                                            | delta |
| ---- | -------- | ----------- | ------------------------------------------------------------------- | ----- |
| ship | PR #4187 | merge green | merged c21386597; checks failed=[] pending=[] (GitGuardian SUCCESS) | 0     |

## 2026-12-15 tick 14 — is_ru plumbed into VideoTaskContext (watchdog notices RU/EN)

| kind  | case                          | expected                                            | observed                                                                                                          | delta |
| ----- | ----------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----- |
| feat  | VideoTaskContext.isRu         | saved at every production saveTask                  | 3 sites: ai-reels wizard (isRussianFromState), generateImageToVideo (isRu param), handleTextToVideoDirect (is_ru) | 0     |
| feat  | watchdog user notice language | follows task.isRu; unknown = RU (previous behavior) | noticeIsRu(task) in watchdogCore, shell passes store ctx.isRu                                                     | 0     |
| test  | language vectors              | true/false/undefined, RU+EN copy                    | 7 asserts in render-watchdog-core (10 tests total)                                                                | 0     |
| scope | affected suites               | green                                               | watchdog-core + 2 reliability suites: 29 passed; tsc 0                                                            | 0     |
| spec  | .t27 binding                  | spec-first                                          | t27c compiler not available in this env; rule recorded here as spec debt (noticeIsRu carries t27-plumbing escape) | debt  |
| ship  | PR                            | merge green                                         | pending                                                                                                           | -     |

## 2026-12-15 tick 14 — shipped

| kind | case     | expected    | observed                                                            | delta |
| ---- | -------- | ----------- | ------------------------------------------------------------------- | ----- |
| ship | PR #4188 | merge green | merged c3e501e8e; checks failed=[] pending=[] (GitGuardian SUCCESS) | 0     |

## 2026-12-15 tick 15 — competitor recon: pay-moment fairness → issues

| kind  | case                        | expected              | observed                                                                                                     | delta     |
| ----- | --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------ | --------- |
| recon | pre-payment preview         | competitor parity gap | #4189: charge at ai-reels-render-wizard.ts:1459 is blind (no visual artifact pre-charge; only cost text)     | gap named |
| recon | cancel+refund before render | competitor parity gap | #4190: all cancel buttons pre-charge; post-charge no cancel; refund blocked post-dispatch by #1331 mint rule | gap named |
| scope | no code change this tick    | issues only           | 2 issues with contract/measure/acceptance                                                                    | 0         |

## 2026-12-15 tick 16 — #4190 implemented, PR #4191 merged (09decfde8)

| kind | case                          | expected                                                     | observed                                                                                           | delta  |
| ---- | ----------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------ |
| impl | paid-cancel window (ai-reels) | cancel after charge, before dispatch, refund once            | 20 s window: CancelWindow core + wizard wiring; dispatch waits on window; late tap refused (#1331) | merged |
| test | core behavior                 | once-per-job payout, boundary race                           | 7 tests green (fake timers); dispatch-guard ratchet green; tsc clean                               | rc=0   |
| debt | window persistence            | crash in window = charge lost to neither dispatch nor refund | named in PR; watchdog STUCK alert is the net; follow-up issue needed                               | open   |

## 2026-12-15 tick 17 — #4190 parity: hedra window, PR #4192 merged

| kind  | case                       | expected                      | observed                                                                           | delta  |
| ----- | -------------------------- | ----------------------------- | ---------------------------------------------------------------------------------- | ------ |
| impl  | paid-cancel window (hedra) | same window as ai-reels       | CancelWindow core reused; dispatch waits; refund once; late tap refused            | merged |
| scope | fal-render                 | window only where money flows | fal charge is an unreachable sketch (eslint no-unreachable) — skipped deliberately | 0      |
| test  | wiring ratchet             | both wizards pinned           | ratchet parameterized; 68 tests green; tsc 0                                       | rc=0   |

## 2026-12-15 tick 18 — #4190: refund lost cancel windows after a crash, PR #4193 merged

| kind | case                  | expected                                             | observed                                                                                                       | delta  |
| ---- | --------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------ |
| impl | lost-window refund    | crash inside the 20 s window must not eat the charge | store stamp paidCancelUntil+costStars set before the window; dispatch overwrite drops it; cancel deletes it    | merged |
| impl | watchdog money writer | refund only on definitive "never dispatched"         | findLostWindowTasks (pure, 60 s grace); cron credits MONEY_INCOME once per job, deletes entry in the same pass | merged |
| test | core + money guards   | expired stamp pays once, no stamp pays never         | +7 core tests (31 total green); 151 money files / 800 tests green after allowlisting the site with rationale   | rc=0   |

## 2026-12-15 tick 19 — #4189 preview before payment, PR #4194 merged

| kind | case                | expected                                    | observed                                                                                             | delta  |
| ---- | ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------ |
| impl | pre-charge preview  | person sees the purchase before the charge  | avatar photo resent with caption quoting intro texts; zero provider cost, zero latency; both wizards | merged |
| test | order + best-effort | preview strictly before charge, never gates | +6 tests green (21 total in scope); order ratchet over both wizard files; tsc 0                      | rc=0   |
| debt | conversion delta    | measured before/after the change            | preview logged in prod; funnel metric needs a live sample — follow-up issue                          | open   |

## 2026-12-15 tick 20 — paywall subscribe stays inside Telegram, PR #4196 merged

| kind | case               | expected                                  | observed                                                                                                 | delta  |
| ---- | ------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------ |
| impl | paywall deeplink   | t.me goes through WebApp.openTelegramLink | PaywallModal routed via window.open -> external browser/blocked; now guarded openTelegramLink + fallback | merged |
| test | ratchet            | t.me URL, no telegram.me, guarded open    | +2 ratchet checks green; neighbor login-link test green; player tsc 0                                    | rc=0   |
| meta | issue housekeeping | follow-up + SHA comments                  | #4195 created (preview conversion metric); #4190/#4189 commented with SHAs                               | done   |

## 2026-12-15 tick 21 — paywall sells the club, PR #4197 merged

| kind | case             | expected                                    | observed                                                                                                | delta  |
| ---- | ---------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------ |
| impl | honest paywall   | offer exactly what is for sale              | three fake tiers (99/299/999 USD) replaced by one CLUB card: 10000 stars / 30 days, 30% cashback, Stars | merged |
| test | guards + ratchet | types 0, paywall tests green                | player-types 0; 25/26 vitest - the 1 red is pre-existing on clean HEAD (loginFallback, widget case)     | rc=0   |
| find | pre-existing red | loginFallback.test.ts fails without my diff | reproduced via git stash; not this tick's diff - logged for a future fix                                | open   |

## 2026-12-15 tick 22 — login widget on both real hosts, PR #4198 merged

| kind | case           | expected                       | observed                                                                                         | delta  |
| ---- | -------------- | ------------------------------ | ------------------------------------------------------------------------------------------------ | ------ |
| impl | widget domains | both mini app origins accepted | duplicate 'app.t27.ai' entry had dropped the Railway origin; restored, per botfather-main-app.md | merged |
| test | suite honesty  | zero red in player suite       | loginFallback 4/4 (the last pre-existing red) green; Auth dir 22/22; types ratchet green         | rc=0   |

## 2026-12-15 tick 23 — publish thumbnail URL fix

| kind | case              | expected                         | observed                                                                                     | delta  |
| ---- | ----------------- | -------------------------------- | -------------------------------------------------------------------------------------------- | ------ |
| impl | publish thumbnail | use generated image URL as thumb | handlePublish passed `undefined` (TODO); now uses `result.url` consistent with video preview | merged |
| test | typecheck         | 0 type errors                    | 0 errors (porog 0); previously 0, still 0                                                    | rc=0   |

## 2026-12-15 tick 24 — Pareto acceleration options (planned)

| kind | case | expected | observed | delta |
| ---- | ---- | -------- | -------- | ----- |
