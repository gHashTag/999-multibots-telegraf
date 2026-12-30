# Room project: live Builder run and real-Postgres checks (2026-12-30)

Evidence for PR #4283 (`feat/room-project`).

## Real Postgres (15 and 16)

- `migration-pg15.log`, `tests-pg15.log`: Postgres 15.20. Migration up #1, repeat up #1 (idempotent), down, up #2. Then 18/18 tests: `rooms.test.ts` 13 + `room-project.test.ts` 5.
- `migration-pg16.log`, `tests-pg16.log`: Postgres 16.16. Same migration sequence and 18/18 tests.

## Live Builder run (real model, local `claude` CLI, real Postgres 16)

The server ran the real `handleRooms` from this branch on a temporary Postgres 16.16 database. Telegram auth and non-room API were mocked. The Builder door called the installed `claude` CLI (`glm-4.5-flash`, exit 0), not a preset answer.

The prompt asked the model to write three `room-project` blocks: `index.html`, `../x` and `run.sh`.

- Saved project (`project.json`): room `builder`, `entry: index.html`, `rev: 1`, files = `index.html` only (1267 bytes). The blocks `../x` and `run.sh` were dropped.
- Room state after the run (`room-after.json`): the raw model reply is in `lines`, including all three blocks. Room `givel` had no project.
- Screenshots: `desktop-1-chat-builder.png`, `desktop-2-preview.png`, `desktop-3-code.png`, `mobile-1-chat-builder.png`, `mobile-2-preview.png`, `mobile-3-code.png`.

This proves the write guard, which does not depend on the model. It does not prove the production `crew-gate` unix-socket path (no socket on this machine).
