# AI browser + agent/person handoff + Telegram userbot night loop (2026-10-03)

<!-- loop-branch: feat/browser-userbot-loop -->
<!-- loop-not-mine: .claude/launch.json -->

**Owner since 2026-10-06: the Queen.** The scheduled round
`queen-browser-social-round` (agent `.claude/agents/browser-desk-keeper.md`,
every 2 h) takes the next unchecked items below, at most two coder bees per
round, and ticks them off in the bee's own PR. The local cron 8eb28a55 that
started this plan is retired. Older tick recipe, kept for a hand-run tick:
`TRI_LOOP=browser ./bin/tri loop` -> `TRI_LOOP=browser ./bin/tri loop-guard start`
-> one plan item -> commit by name -> `TRI_LOOP=browser ./bin/tri loop-guard end`.
One item per tick; a tick that finds the tree dirty finishes or reverts first.
Never: post to his networks, run `tidy apply`/`blog-share reoffer --apply`,
send real cards (`ask`, `tidy ask`) without a reason written here first.

## СЕЙЧАС В РАБОТЕ

Taken items: item -> branch, dispatched 2026-10-06 12:00 UTC. When an item
frees is a rule of the round (`.claude/agents/browser-desk-keeper.md`, "The plan
is yours too"); it is not repeated here.

Every PR carries `owner-approved-foreign` with the owner's chat approval of
2026-10-06 quoted. The coder bee removes its item's line here in its own PR,
next to the tick.

## Что уже есть

browser_tidy (#3406), desk ask (#3503), frames (#3507), hit-test (#3515),
watch-only link (#3510), probe reads (\_meta.probe), per-question TTL (#3235).

## План

Sources: browser audit (B#), userbot audit (U#), competitors (C#) -- tick 1, 03.10.
Each item = one coder bee (worktree) -> one PR -> a DIFFERENT reviewer bee merges.

- [x] A. Userbot errors (U3,U4): gramjs FloodWaitError text ("A wait of N seconds"), PEER_FLOOD,
      AUTH_KEY_UNREGISTERED/SESSION_REVOKED/AUTH_KEY_DUPLICATED/USER_DEACTIVATED in plain words;
      floodSleepThreshold 5; client() tells "session dead" only on auth codes, a network error is "temporary". (#3795)
- [x] B. One yes unlocks every guarded site (B3,U6): markAllowed only for act-kind approvals, bound to the host. (#3789)
- [x] D. crm_duet sends for real by default (U1): dry_run defaults to true, and a dry run is free: every priced tool refused (crm-duet.t27 v5). (#3794)
- [ ] C. Wheel after the person types (B2) + Telegram Allow hands the wheel back like the app (B5) + browser_status shows wheel / waitingOn (B6).
- [ ] E. closePage throws on !ok, browser_close_tab refuses the last tab, focus_tab is an acting tool (B7,B8).
- [ ] F. A late answer wakes the agent (B1) + ask_permission returns id and reuses an open same question (B4).
- [ ] G. Failed confirm does not restore dead buttons (U2) + bot->render post timeout (U7).
- [ ] H. Telegram ask failure surfaced: notified:false (B11, U6 silent sender).
- [ ] I. Userbot liveness: last_ok/last_error, owner told once on revocation, `tri userbot` (U5).
- [ ] J. Owner typed by hand in a business DM -> agent quiet there 30 min (C1).
- [ ] K. Old "Ввести" deep link bound to the request id (B10); health.ts blank-tab leak (B9).
- [ ] L. Journal/report words for ask_input/focus_tab/tidy + site on clicks (B12); stale "not built" notes (B13).
- [ ] N. The agent starves for a model (measured 2026-10-06, see Журнал): N1 the Zep relay yields
      to the agent (in-flight cap 1, 3 s gap, own key `ZAI_RELAY_API_KEY`); N2 zai-lite on its own
      key `ZAI_LITE_API_KEY`; N3 after both deploy, set the keys (owner said yes 06.10): relay +
      Zep `ZEP_OPENAI_API_KEY` = account 3 together, lite = account 2; N4 top up `reserve` (owner).
      N2 done in #3788 and N1 in #3791, both deployed; N3 done 2026-10-06 (see Журнал); N4 remains
      (owner). N5 MEASURE before any code: after 24 h on split keys, count skips and outcomes
      (command in Журнал). Only if turns still end `outcome:error` because zai answers 1305 and
      zai-lite then "talked instead of calling" outside a toolsOnly turn, dispatch a bee: one
      short-backoff retry of zai on 1305 before zai-lite, or lite out of tool-needing turns.
      Measure first: a fix for a cause nobody counted is a guess.
- [ ] M. Telegram start card: "take the wheel" / "pause" buttons (B14, C3/C4).

## Журнал

- 2026-10-06. Owner: "why does browser work stall?" The browser was healthy (pod up 49 h,
  8 networks signed in). The AGENT starved: render logs 05:00-11:32 UTC, 15 of 45 turns
  `outcome:error`; zai 429 x33, reserve "no funds" x19, nemotron "16/16 workers" x16,
  zai-lite "talked instead of calling" x18. Zep memory made 630 relay calls (~97/h, bursts
  of 15-30) on the agent's own z.ai key. Probes: production key -> 1302 (per-key limit) 3/3
  even on glm-4.5-flash; three other accounts -> 200 on glm-4.5-flash; glm-4.7-flash ->
  1305 (model overloaded, any key) on 3 of 4. Lesson: when "the browser stalls", read the
  agent's provider lines first -- `[agent] provider skipped` and `"outcome":"error"` in
  `platform logs --service vibee-render --environment production --lines 5000`.
- 2026-10-06. N2 (#3788): zai-lite reads `ZAI_LITE_API_KEY`, falling back to `GLM_API_KEY`;
  a 429 line names the vendor code; while both routes share one key, a 1302 on zai skips
  zai-lite for that turn (1305 does not). Tests 12/12 + 71/71 neighbours, run locally (runner
  gave no result); 3 mutants caught. Nothing changes until `ZAI_LITE_API_KEY` is set on
  vibee-render after the deploy (N3: account 2).
- 2026-10-06. B (#3789): a yes now unlocks one place for one purpose -- only act-kind approvals
  (ask_permission, choice) mark the window, bound to the exact host of the agent's page; a yes
  with no host fails closed. Two mutants killed (8/96, 2/44). Review questions: desk rounds on
  "ask" sites now need a yes per exact site; accounts.google.com and mail.google.com each need
  their own yes (exact host, not registrable domain).
- 2026-10-06. N1 (#3791): the Zep relay holds at most `ZAI_RELAY_MAX_INFLIGHT` upstream calls
  (default 1), started at least `ZAI_RELAY_MIN_GAP_MS` apart (default 3000); over either line it
  answers 429 `relay_busy` with Retry-After and does not call Z.AI. Zep v0.27.2 retries that
  429: retryablehttp honours Retry-After, 5 retries, then watermill retries the task 5 more
  times, then poison_queue. The messages are kept; only that summary/intent can be lost.
  Rollout: deploy first, then set `ZAI_RELAY_API_KEY` on vibee-render and
  `ZEP_OPENAI_API_KEY` on zep to the SAME value TOGETHER (account 3, N3). One without the other
  = 403 on every zep call. Tests 25/25 + 27 neighbours, run locally (runner gave no result); 2
  mutants caught.
- 2026-10-06. A (#3795): gramjs flood/slow-mode waits (`.seconds`, "A wait of N seconds"),
  PEER_FLOOD and dead-login codes reach the person in plain Russian (`tg-errors.ts`);
  floodSleepThreshold 5; the login probe is `updates.GetState`, and only auth codes say
  "session expired" -- a timeout is "temporary" with its code. 179/179 locally (runner gave
  no result 3 times); 2 mutants killed (5 tests). Push gate caught `@SpamBot` in no-dossier
  (allow-listed) and a shared render node_modules (`tri wt-deps`).
- 2026-10-06. N3: keys set blind (hash check only). vibee-render `GLM_API_KEY` = account 1,
  `ZAI_LITE_API_KEY` = account 2, `ZAI_RELAY_API_KEY` and zep `ZEP_OPENAI_API_KEY` = account 3,
  set together. Render log of the next deploy (259 lines): zero 1302; left were zai 1305 x2,
  one zai 60 s timeout (breaker opened 120 s), zai-lite "talked instead of calling", nemotron
  16/16, reserve no funds, one `outcome:error`. 1305 is glm-4.7-flash overloaded for every
  key, so it goes to zai-lite by design (provider.ts KEY_WIDE_LIMIT_CODES). Re-measure (N5):
  `platform logs --project 999 --environment production --service vibee-render --lines 5000 | grep -oE 'provider skipped: [a-z-]+: [^:{]{0,40}|"outcome":"[a-z]+"' | sort | uniq -c`.
  The check runner was stuck all day (#3792, deployed 13:54Z): an orphan vitest held the
  queue. "the runner gave no result" with an empty `GET /status` queue is a busy or cut
  request, not the old stall -- re-run once before running locally.
- 2026-10-06. D (#3794): crm_duet runs for real only on an explicit `dry_run:false`; missing,
  null or any other value is a dry run that sends nothing, and its answer says how to go real
  (only after the owner's yes for this run). Callers all pass dry_run explicitly. Tests 95/95 +
  121/121 with provider.test, run locally (runner gave no result 3x); mutant `=== true` killed
  (1/95). Schema prose trimmed to keep the compact kit under 7300 tokens. Review round: null,
  "false", 0 and "no" each pinned as a dry run; the reviewer's mutant killed on platform (2/99).
  Then the owner: a dry run is FREE. Spec first, crm-duet.t27 v4 (t27#6897): no paid tool on
  any seller turn of a dry run, a paid call refused before its handler, nothing charged; the
  brief says so. platform: 129/129 (crm-duet, provider, spec test); mutant "dry run offers paid
  tools again" red 3/103; spec mutants 22/22 killed.
  Review round 2: v4's six-name list missed lipsync_generate, story_reel, split_reel and
  crm_voice_clone, which charge. crm-duet.t27 v5: a paid tool is one with a price > 0. The set
  is derived from TOKEN_PRICES (tool-charges.ts, `charges` on borrowing tools); no list.
  platform: 145/145 (8 files) + 303/303 neighbours; mutants 25/25 killed. Lesson: a list of
  "what costs" drifts the day a new tool charges -- derive it from the price source.

## Competitors (tick 1, 03.10 research; sources in the tick-1 report)

Cheap mechanisms we likely lack, ranked:

1. Userbot/business DM: owner typed by hand in a chat -> agent quiet there N min (Chat Data, Telegram toggleConnectedBotPaused).
2. Handoff outcome: Done / Failed(reason) + per-handoff timeout up to 30 min (Cloudflare Browser Run handoff API).
3. Watch Mode on sensitive sites: pause when the person's app tab is hidden (Atlas; untested there).
4. Timeout escalates and parks the task, does not fail it (Manus take-over notifications).
5. Action-only critic + after N vetoes fall back to ask-every-step (Gemini UAC, Claude in Chrome).
6. Task origin set: navigation off the derived domains needs a check (Gemini Agent Origin Sets).
7. Model-generated URLs / "user already agreed" page text untrusted (Dia, Comet).
8. Per-step screenshot timeline; userbot send queue ~1 msg/s/chat + jitter + cached resolveUsername + one-tap revoke (Telethon practice).
