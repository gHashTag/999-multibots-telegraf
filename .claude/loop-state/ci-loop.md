# CI on platform loop

Loop memory for the 15-minute cron (TRI_LOOP=ci). Read it first; do not redo what
is merged. Epic gHashTag/999-multibots-telegraf#3950. Skill `platform-ci`.

## Rules of the loop

- Decisions go into spec `automation/ci-bridge` (gHashTag/t27) first, then
  `deployment/ci-bridge/bridge.mjs` calls `spec/ci-bridge.logic.ts`.
- Run `node --test deployment/ci-bridge/bridge.test.mjs` and the root vitest on
  `deployment/ci-bridge` before every push; hand-mutate every new rule.
- Never backfill old PRs (SINCE); never run a fork head.
- Merges of ci-bridge changes may be SKIPPED by platform: check `list-deployments`
  and `redeploy` the skipped id.

## СЕЙЧАС В РАБОТЕ

- Tick 4: spec v4 (t27#8558) -- SUITES gains player-lint; check-runner suite
  `player-lint` (PLAYER_LINT_REQUIRED=1: a missing eslint fails, never skips).

## Что уже есть

- #3944 bridge + Actions gated by CI_ENABLED; #3945 SINCE; #3946 app auth;
  #3947 app wins; #3949 check-run mode.

## План

- [x] Live marks without new permissions: the app's own PR comment (spec v3).
- [x] t27#8300 merged.
- [x] platform auto-deploys ci-bridge on merge (the deploy of #3953 built itself).
- [ ] Mark main's head too (base red vs PR red).
- [x] Re-run on request: `/recheck` (spec v2, t27#8310).
- [x] Self-healing deploy when platform skips a merge (spec v2 heal_due).

- 09.10.2026 19:43: live after #3953 -- the Node 22 host runs the spec logic; the app may
  not mark; the fallback token (TRIOS_QUEEN_RELEASE_TOKEN) is refused on this private repo
  too. Only the owner's permission grant unblocks marks. The fallback now lasts one pass.

- 09.10.2026 20:10: self-heal worked live (stale 9e36392d4 -> asked platform -> 82409df40
  deployed). Perms logged: checks=read issues=write pull_requests=write. Spec v3
  (t27#8330) marks by the app's own PR comment. Next: seal-based skip of t27c test-report
  for vendored specs whose sha256 equals the t27 seal (35 of 48 match; full --run 25 s).

- 10.10.2026 12:40: t27#8330 (v3) and #8335 (seal-stands-in) merged; 999 #3963 merged
  (spec --run: 3 compiled, 43 answered by seals). main had 407 player lint errors over a
  406 baseline -- API merges run no hooks, so every push at main was refused (#3969 pays
  two). The bridge never ran the lint ratchet: v4 adds it. `tri ci` printed "no mark" for
  a pending comment mark: a 403 on the status read put GitHub's error JSON on stdout;
  fixed. Main history was rewritten overnight: `git reset` the branch to origin, never
  force-push. Drift NOT mine: crm-client-workspace v5<6, tri-claim-batch v1<2,
  tri-wallet-chains v2<3 (999 lags t27; #3968 is on tri-wallet).
- t27 seal merge conflict: master re-minted seals as seal_schema 2 (t27c 0.5.2). Take
  ours, rebuild t27c from the merged tree (CARGO_TARGET_DIR=/home/user/t27/target, ~2 min),
  `t27c seal --save` again. spec_hash is the same across schemas.
