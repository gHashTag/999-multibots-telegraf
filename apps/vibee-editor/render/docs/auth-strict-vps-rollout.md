# render authMode: from warn to strict on the VPS (proposal, no prod change)

## What is true today (measured 2027-01-01)

- `/health` answers `authMode: "warn"` on the VPS render.
- `auth.ts` mode(): a **deployed** instance (RAILWAY_GIT_COMMIT_SHA /
  RAILWAY_ENVIRONMENT set) is hardwired to `enforce` — fail-closed since #902.
  The VPS container sets neither marker (`/health` answers `version: "unknown"`),
  so mode falls back to `RENDER_AUTH_MODE`, which is unset in
  `/opt/t27ai-render/.env` → **warn**: requests that would be rejected are only
  logged (`🔒 [auth] ПРОПУЩЕНО (режим warn)` in the container log).

## Reachable right now with NO credential (curl from outside, warn mode)

| Endpoint | Code path | Answer today |
|---|---|---|
| /health, /api/providers | PUBLIC_EXACT | 200 |
| /mcp | public by design; handler self-checks X-Agent-Key | 200 (no tool runs without a key) |
| /api/agent/chat, /api/agent/history | public by design; handler self-checks initData/agent key | present |
| /renders/, /hls/, /public/, /s3/, /render-temp/, /proxy/image, /api/assets | PUBLIC(_GET)_PREFIXES; assets self-check identity | 200 for GET /renders/x; 401 for a foreign GET /api/assets/123 |
| /cms/<app> (factory apps: goodtime, teahouse, bakery, t27v999) | served by the **editor** container, not the render guard | 200 |

## What breaks if the VPS container is switched to enforce as-is

Only the render guard matters, and the only production caller that carries
nothing is a browser opening a **direct link** to a render-served resource not
in the public lists. Measured candidates:

1. Nothing found at the public-list boundary: the public lists already cover
   media, avatars, ics, meta callback, passport public pages.
2. The factory apps' `/cms/<app>` fetch is on the editor container and is not
   gated by auth.ts at all — unaffected.
3. The real risk class named in auth.ts's own history: callers "we don't know
   about" (the warn-first plan, auth.ts:20). The warn log is the measurement —
   one full day of `ПРОПУЩЕНО (warn)` lines in `/opt/t27ai-render` journal is
   the evidence set; every line names a caller that enforce will start refusing.

## Proposal (docs-only PR; owner runs the prod steps)

1. Read the warn-log for 24 h: `docker logs t27ai-render | grep "ПРОПУЩЕНО (warn)"`,
   group by path+caller.
2. Any caller that must stay: add its exact path to the right public list in
   `auth.ts` (this repo, this PR) with a WHY comment, per the existing style.
3. Make the VPS render count as deployed — the fail-closed path the code
   already implements — by adding the build marker at image build
   (`RAILWAY_GIT_COMMIT_SHA=<git sha>` into the container env at build time,
   same value `/health` uses for `version`), not by hand-editing `.env`.
4. Then `/health` must answer `authMode: "enforce"`, `version: <sha>`; verify
   `/api/agent/history` and one mini-app session still work; rollback = remove
   the marker and `systemctl restart t27ai-render`.

No prod file is touched by this PR.
