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

## Good Time Agency room: real project in the preview (2026-12-30)

- Room `good-time-agency` holds the built goodtime v2 app (from gHashTag/ghashtag.github.io `apps/goodtime/index.html`), split into 6 files so each fits the room project bounds: `index.html` (18 KB), `goodtime.css` (111 KB), `goodtime-0.js` (35 KB), `goodtime-1.js` (67 KB), `goodtime-2.js` (3.7 KB), `goodtime-3.js` (63 KB); total 298 KB. Written to `/api/rooms/good-time-agency/project` (rev 1); `project-post.json` is the request body.
- Spec bound change in `room-project.t27`: `FILE_BYTES_MAX` 64 KiB -> 128 KiB, `TOTAL_BYTES_MAX` 256 KiB -> 384 KiB, `BODY_BYTES` 320 KiB -> 448 KiB. Preview CSP allows `img-src`/`media-src` from `https://app.t27.ai` and `'wasm-unsafe-eval'` for the inline particle engine; `connect-src` stays `'none'`.
- Screenshots in `goodtime-room/`: `desktop-1-chat.png`, `desktop-2-preview.png`, `mobile-1-chat.png`, `mobile-2-preview.png` — preview shows the Good Time Agency app (Home / Tours / Events / Plan), heading `Good Time Agency`, no page errors.
