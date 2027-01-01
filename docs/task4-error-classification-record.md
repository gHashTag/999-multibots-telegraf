# Task 4 — Error classification record (VPS `docker logs t27ai-bot`)

**Source:** `ssh t27-vps 'docker logs t27ai-bot'` → `/tmp/vps-docker-logs.txt` (760 lines, 2027-01-01 10:47 → 12:50+).
**Container status:** `t27ai-bot` `Up 2 hours (healthy)` — docker healthcheck passes.

## Result

| Category        | Lines                                                    | What they are                                                                                                                                                                                                                                              | Verdict                                                                                       |
| --------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Real errors     | 261, 280, 300 (+ stack traces 262-276, 281-295, 301-316) | `[Inngest] error - TypeError: fetch failed`, cause `connect ECONNREFUSED 127.0.0.1:8288`. Three sync attempts (10:47:18, 10:47:23, 10:47:33), each followed by INFO `[INNGEST SYNC] sync attempt failed` (278, 297, 317).                                  | **Real** — same root cause repeated 3× at startup, then stops. No more errors after line 317. |
| False positives | 54, 177, 230, 231                                        | Keyword-matched INFO lines: "Critical Error Monitor" is a registered function _name_; "afterFailedProbes" is health-monitor config; `planB.error:"URL not configured"` is expected webhook config (planB not configured); webhook startup reports HEALTHY. | **Not errors** — informational, by design.                                                    |

**Total keyword matches:** 16 lines → **3 real error occurrences** (one root cause retried 3×) + **13 stack-trace/INFO companion lines**. Of the standalone log _messages_, **3 real** (261, 280, 300) and the rest informational.

## Root cause

Inngest client attempts to register functions at `http://127.0.0.1:8288/api/...` but nothing listens on port 8288 (`ss -ltnp` shows only 8096). This is an **infrastructure/config issue** (Inngest sidecar not bound to 127.0.0.1:8288 on this host), **not** a code regression from deploy commit `91219697e`. The bot is otherwise healthy: `/health` requests answered, notifications poller alive (`polls:90`), webhook endpoints HEALTHY.

## Sign-off

Pending owner sign-off. Classification recorded here; no rollback triggered by these logs.
