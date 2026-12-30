# T27 Room Project PR Stack

## Merge order and dependencies

```
#4283  feat/room-project   room-project.t27 bounds + CSP + goodtime v2 in good-time-agency
   │
   ├── #4285  feat/room-mcp   MCP tools for room projects (depends on #4283 bounds/CSP)
   │
   └── #4287  feat/room-seed  Auto-seed default T27 project in new rooms (depends on #4283)

#4284  feat/room-kit   T27 UI Kit for room controls (independent, no dependency)
```

| PR    | Branch              | Depends on | Status                | Purpose                                                                                                                                                                        |
| ----- | ------------------- | ---------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| #4283 | `feat/room-project` | —          | Merged                | Raised room project bounds (128 KB/file, 384 KB total, 448 KB body), added `https://app.t27.ai` media CSP, posted goodtime v2 to `good-time-agency` room (rev 1)               |
| #4284 | `feat/room-kit`     | —          | Open (5a953bc)        | Move RoomList and RoomPeople controls onto the T27 UI Kit — independent of room-project stack                                                                                  |
| #4285 | `feat/room-mcp`     | #4283      | Open (ccd7c3c + docs) | MCP tools (Builder orchestrator, Open Trace) for room project management — consumes #4283 bounds/CSP                                                                           |
| #4287 | `feat/room-seed`    | #4283      | **MERGED**            | Auto-seed default T27 UI Kit project when a new room is created via POST /api/rooms; template in room-project.t27; HTML-escaping; ON CONFLICT DO NOTHING; seed error non-fatal |

## Verification summary (#4287)

- `rooms.test.ts`: 21/21 on real Postgres (port 5432, DB `rooms_test`)
- `render/src/rooms/room-project.test.ts`: 5/5
- `packages/vibee-atoms/src/spec/room-project.test.ts`: 5/5
- `check-t27-specs`: 125 bound, every law holds
- `tsc --noEmit`: clean
- Pre-commit + pre-push hooks: all pass
- CI on PR #4287: all checks passed (GitGuardian SUCCESS, others SKIPPED), merged via squash

## Next steps

No further room features until an independent review of this stack (#4283 → #4285 → #4287). Return to T27_CHAT_INTEGRATE.
