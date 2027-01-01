# A person's own provider keys

Rules: `specs/automation/hive-contributor-keys.t27` (v4). Host:
`apps/vibee-editor/render/src/hive/contributor-keys-route.ts`.

The page `/game/account` adds, replaces, checks, turns on or off and deletes one
key per provider (NVIDIA, Z.ai, Kie). Routes: `GET/POST /api/hive/keys`,
`POST /api/hive/keys/:provider/{check,enable,disable}`,
`DELETE /api/hive/keys/:provider`. Only an app session or a signed Telegram
launch opens them; answers carry provider, mask, state and times.

Keys are used for the chat of the person's own turn only. Business chats,
unattended sweeps, pictures, video and voice run on the common keys.

The render needs `META_TOKEN_KEY` (the sealing secret it already uses for social
tokens) and its Postgres, where it creates `person_provider_keys`. Without
either the routes answer 503 and save nothing. Changing `META_TOKEN_KEY` makes
stored keys unreadable; people enter them again.

The hive proxy (`/api/hive/proxy/v1/messages`, off unless `HIVE_PROXY=on`)
still needs a key server at `QUEEN_BASE_URL`; there is no default address.
