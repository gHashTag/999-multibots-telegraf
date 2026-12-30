# Room MCP tools: live run on a real model and real Postgres (2026-12-30)

Evidence for PR #4285 (`feat/room-mcp`, stacked on #4283).

## Setup

- Temp Postgres 16.16 (embedded, port 55434), database `rooms_test`.
- Local server run from the clean worktree `feat/room-mcp` with `handleRooms` and `handleMcp` (the `/mcp` gate). Telegram auth was mocked with `X-Who` / `mock-telegram`.
- Owner actor: telegram id `144022504` (member and owner of room `builder`). Foreign actor: `144022506` (member of `givel`, not of `builder`).
- MCP client: installed `claude` CLI 2.1.358 with `--mcp-config` pointing at `http://127.0.0.1:8899/mcp` (HTTP MCP, header `X-Who: 144022504`), `--strict-mcp-config`, `--tools ""`, `--allowedTools mcp__room-tools__room_project_write`.
- Model: **glm-4.7-flash** through z.ai (`~/.claude/settings.json` default `glm-4.5-flash` returned HTTP 529 overloaded; `glm-4.5`, `glm-4.5-air`, `glm-4.6`, `glm-5.3-flash` returned HTTP 429 code 1113 "Insufficient balance"; `glm-4.7-flash` answered HTTP 200). The run below used `glm-4.7-flash`.

## Live model run: PASS

Raw stream: `model-run-glm-4.7-flash.jsonl`.

- The model called `ToolSearch` then `mcp__room-tools__room_project_write` with arguments `room: "builder"`, `agent_name: "builder"`, `entry: "index.html"`, `files: {"index.html": "<T27 page with heading Builder MCP live>"}`.
- The tool answered with the saved project (`rev: 2`).
- The model replied: "Project saved to builder room with revision 2."

Database after the run (`projects.json`, `open_trace.json`):

- `team_room_projects`: room `builder`, `entry: index.html`, `rev: 2`, one file `index.html` (328 bytes), heading `Builder MCP live`. No other room has a project.
- `open_trace` row id 5: `agent_name: builder`, `tool: room_project_write`, `room: builder`, `actor: 144022504`, `ok: true`, `error: null`, `ms: 45`.

## Negative probes over MCP (`negatives.jsonl`)

| Who                                            | Call                                         | Answer                     | Trace                                    |
| ---------------------------------------------- | -------------------------------------------- | -------------------------- | ---------------------------------------- |
| `144022506` (member of `givel`, not `builder`) | `room_project_write` into `builder`          | `isError: true`, `no_room` | id 1, `actor 144022506`, `error no_room` |
| `144022504` (owner)                            | `room_project_write` with `../x`             | `isError: true`, `project` | id 2, `error project`                    |
| `144022504` (owner)                            | `room_project_write` with `run.sh`           | `isError: true`, `project` | id 3, `error project`                    |
| `144022504` (owner)                            | `room_project_read` (before the model write) | project `null`             | id 4, `ok: true`                         |

## Screenshots of the chat after the live write

Desktop 1280x800: `desktop-1-chat.png`, `desktop-2-preview.png`.
Mobile 390x844: `mobile-1-chat.png`, `mobile-2-preview.png`.
Both show the chat and the room project preview with the heading `Builder MCP live`; page errors: none.

## Postgres 16 tests

`tests-pg16.log`: `room-tools.test.ts` + `rooms.test.ts` + `room-project.test.ts` = 31/31 passed on Postgres 16.16.

## tool-groups.logic.ts regeneration

`tool-groups-regen.log`: regenerated with `node scripts/t27-logic.mjs` (t27c 0.5.2, zig 0.16.0; spec copied to a temp checkout at `/tmp/t27-checkout/specs/automation/tool-groups.t27`). Output: 3 fns lowered, 0 not. The regenerated file is byte-identical to the file in this PR (`git diff` empty), so no manual `spec-sha256` edit remains.
