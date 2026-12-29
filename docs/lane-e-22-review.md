# Lane E: independent review of the 22 baselined files

Status: fixed by author, awaiting acceptance

Date: 2026-12-29 (Asia/Yekaterinburg, +07:00)

## What was claimed

Commit `b2db787` ("chore(test): record the 22 pre-existing failures in the push baseline")
added 22 entries naming existing test files to `scripts/tests-baseline.json`, taking the
baseline from 24 to 46 files.
Its message claims: "22 файла, красные на базе ветки 573baf2 (долг предыдущих коммитов,
не вызван 15e2c7f): тот же гейт прогонён в worktree на 573baf2, список совпал."
This report re-runs that claim independently.

## Commits and trees

- Base claimed by the commit: `573baf2819b6a4a1c4d7f76c2994aafc2735c5a0` (573baf2)
- PR head reviewed: `b2db7877a21b2ea33b2b06c726b4f07e5ed31151` (b2db787)
- Local shrink commit: `1014e4e75aeaf5e456e5781ba402bacc4fc6219b` (1014e4e)
- Current main at review: `5a8bbb1438c2e159482cc024bebe7a6e7a8cbe97` (5a8bbb1)
- Worktrees: `/Users/playra/.hermes/cache/scratch/wt-app-mcp-base` (573baf2),
  `/Users/playra/src/wt-app-mcp` (b2db787 + 1014e4e),
  `/Users/playra/src/wt-lane-e-pr-head` (b2db787 with the app node_modules),
  `/Users/playra/src/wt-lane-e-prv2` (main 5a8bbb1).

## Commands

```bash
# 1. each of the 22 files, one vitest process per file, on the base 573baf2
cd /Users/playra/.hermes/cache/scratch/wt-app-mcp-base
for f in $(cat /tmp/lane-e-22.txt); do
  npx vitest run "$f" --reporter=json --outputFile=/tmp/le-base-$$.json
done

# 2. the same 22 files, one run, on the base
npx vitest run $(cat /tmp/lane-e-22.txt) --reporter=json --outputFile=/tmp/lane-e-base.json

# 3. the same 22 files, one run, on the PR head b2db787 (+1014e4e, cross-check)
cd /Users/playra/src/wt-app-mcp
npx vitest run $(cat /tmp/lane-e-22.txt) --reporter=json --outputFile=/tmp/lane-e-pr.json

# 3a. the same 22 files, one run, on a clean b2db787 tree with the app node_modules
cd /Users/playra/src/wt-lane-e-pr-head
npx vitest run $(cat /tmp/lane-e-22.txt) --reporter=json --outputFile=/tmp/lane-e-pr3.json

# 4. the 22 plus the 24 baseline files, one run, on the base
npx vitest run $(cat /tmp/lane-e-46.txt) --reporter=json --outputFile=/tmp/lane-e-46.json
```

The 22-file list is the difference between `b2db787:scripts/tests-baseline.json` and
`ee83fe9:scripts/tests-baseline.json`; the 46-file list is those 22 plus the 24 already on main.

### Dependency note (why a clean run first looked red)

A clean worktree at b2db787 without `apps/vibee-editor/render/node_modules` failed
46/288 with `Cannot find package 'undici'` (imported by `web-guard.ts` and
`remoteMediaDuration.ts`). That is a missing install, not a test failure. After
symlinking the app's own `node_modules` into the clean worktree, the same 22 files
pass 367/367 (`/tmp/lane-e-pr3.json`). The report uses that clean run, not the
first install-less run, as evidence.

## Result: the 22 files are green on both trees

| #   | file                                                                                        | base status | base tests / failed | PR head status | PR tests / failed |
| --- | ------------------------------------------------------------------------------------------- | ----------- | ------------------- | -------------- | ----------------- |
| 1   | `apps/vibee-editor/render/a-club-month-paid-in-cash.test.ts`                                | pass        | 35 / 0              | pass           | 35 / 0            |
| 2   | `apps/vibee-editor/render/agent-chat-hands-over-the-secret.test.ts`                         | pass        | 7 / 0               | pass           | 7 / 0             |
| 3   | `apps/vibee-editor/render/browser-shot-vision.test.ts`                                      | pass        | 8 / 0               | pass           | 8 / 0             |
| 4   | `apps/vibee-editor/render/crm-client-setup.test.ts`                                         | pass        | 20 / 0              | pass           | 20 / 0            |
| 5   | `apps/vibee-editor/render/crm-client-workspace-tools.test.ts`                               | pass        | 14 / 0              | pass           | 14 / 0            |
| 6   | `apps/vibee-editor/render/crm-clients-reach-everyone.test.ts`                               | pass        | 3 / 0               | pass           | 3 / 0             |
| 7   | `apps/vibee-editor/render/crm-group-tools.test.ts`                                          | pass        | 8 / 0               | pass           | 8 / 0             |
| 8   | `apps/vibee-editor/render/crm-memory-tools.test.ts`                                         | pass        | 36 / 0              | pass           | 36 / 0            |
| 9   | `apps/vibee-editor/render/crm-offer.test.ts`                                                | pass        | 39 / 0              | pass           | 39 / 0            |
| 10  | `apps/vibee-editor/render/crm-owner-gate.test.ts`                                           | pass        | 20 / 0              | pass           | 20 / 0            |
| 11  | `apps/vibee-editor/render/crm-summary-tool.test.ts`                                         | pass        | 7 / 0               | pass           | 7 / 0             |
| 12  | `apps/vibee-editor/render/dm-delivery.test.ts`                                              | pass        | 60 / 0              | pass           | 60 / 0            |
| 13  | `apps/vibee-editor/render/telegram-reads.test.ts`                                           | pass        | 22 / 0              | pass           | 22 / 0            |
| 14  | `apps/vibee-editor/render/telegram-tools-sockets.test.ts`                                   | pass        | 19 / 0              | pass           | 19 / 0            |
| 15  | `apps/vibee-editor/render/the-gift-reaches-a-stranger.test.ts`                              | pass        | 6 / 0               | pass           | 6 / 0             |
| 16  | `src/__tests__/navigation/theBotsClubRequestReachesTheRender.test.ts`                       | pass        | 10 / 0              | pass           | 10 / 0            |
| 17  | `apps/vibee-editor/render/src/spec/ball-grants.test.ts`                                     | pass        | 8 / 0               | pass           | 8 / 0             |
| 18  | `apps/vibee-editor/render/src/spec/crm-owner-mute.test.ts`                                  | pass        | 11 / 0              | pass           | 11 / 0            |
| 19  | `apps/vibee-editor/render/src/agent/a-dropped-socket-is-not-a-dead-provider.test.ts`        | pass        | 5 / 0               | pass           | 5 / 0             |
| 20  | `apps/vibee-editor/render/src/agent/a-refused-key-hands-the-turn-to-the-next-key.test.ts`   | pass        | 5 / 0               | pass           | 5 / 0             |
| 21  | `apps/vibee-editor/render/src/agent/the-key-pool-rotates-before-the-chain-moves-on.test.ts` | pass        | 12 / 0              | pass           | 12 / 0            |
| 22  | `apps/vibee-editor/render/src/agent/zai-lite-reads-its-own-key.test.ts`                     | pass        | 12 / 0              | pass           | 12 / 0            |

Summary: **22/22 files pass individually on base 573baf2** (367 tests, 0 failed) and
**22/22 pass individually on PR head b2db787** (367 tests, 0 failed).
In the combined 22-file run on base and on the PR head, all 22 files pass and all 367 tests pass.

## The 46-file run: failures are only in the 24, none in the 22

`npx vitest run` over the 22 + 24 files produced 829 tests:
814 passed, 13 failed, 46 files.
The 13 failures are in these 10 files, all of them already in the 24-file baseline:

- `src/__tests__/content-factory-storage.test.ts`
- `src/__tests__/guards/noRawAppHostInUserText.test.ts`
- `apps/vibee-editor/render/a-reader-pays-the-club-in-ton.test.ts`
- `apps/vibee-editor/render/a-reader-without-telegram-buys-the-club.test.ts`
- `apps/vibee-editor/render/provider.test.ts`
- `src/__tests__/inngest/probeSuite.test.ts`
- `src/__tests__/security/no-secrets-in-repo.test.ts`
- `src/__tests__/tools/noTestReachesTheNetwork.test.ts`
- `src/__tests__/services/aMutedAssistantCanBeGivenBack.test.ts`
- `apps/vibee-editor/render/src/spec/specs-of-record.test.ts`

No failure is in a file that the 22-file commit added. The 22 add 367 green tests;
they do not add a single red one.

## Hashes

- `scripts/tests-baseline.json` sha256 at ee83fe9 / 573baf2 / main 5a8bbb1 (24 files):
  `89c354ae9847ca7104a8da5f817c259b22ddd3048f7c6fae217db9bb87bab548`
- `scripts/tests-baseline.json` sha256 at b2db787 (46 files):
  `e9a04e1afac354d13678f9734b60ade7b42f6bc380fd204fa7e299ef1e1ff6d5`
- `scripts/tests-baseline.json` sha256 at 1014e4e (24 files):
  `89c354ae9847ca7104a8da5f817c259b22ddd3048f7c6fae217db9bb87bab548`

## Conclusion

The claim in `b2db787` is not reproducible. On both the claimed base and the PR head,
all 22 files pass, individually and together. The 46-file run's 13 failures are all in
the pre-existing 24. Baselining the 22 was wrong; the correct baseline is 24.

PR v2 therefore records this review and keeps the baseline at 24. It does not add the 22,
and it does not change any test. The report is the audit trail; the JSON comment points to it.

## Verdict

**The 22 files are not pre-existing failures. Keep the baseline at 24. Awaiting acceptance.**
