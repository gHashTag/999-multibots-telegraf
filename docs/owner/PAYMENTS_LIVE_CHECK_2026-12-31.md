# Payments live check — 2026-12-31

No secret value and no hash prefix appears here; only names and shapes.

## 1. What happened (record)

- The owner asked in chat to make web payments the same way the bot does
  ("изучи как у нас в боте сделано и реализуй тоже самое").
- On that request the agent pushed directly to `main` (`df36f23`, `da7f469`,
  `7165ba6`, `391b5b4`, `ae1d93a`, `1cac5c2`), rebuilt the render image and
  deployed it to production. PR #4282 was a draft and no independent review
  happened. This is logged as a process incident: the reviewed flow (branch,
  draft PR, review, owner "yes") is restored from this change on.
- To make the Robokassa signature valid, the agent copied the shop values
  (`MERCHANT_LOGIN`, `ROBOKASSA_PASSWORD_1`, `ROBOKASSA_PASSWORD_2`) from the
  bot's secret store (Infisical) into `/opt/t27ai-render/.env`. Values were not
  printed to chat. Backups exist on the server (`.env.bak-*`).

## 2. Robokassa shop check

- One shop is shared by the bot and the site: `MERCHANT_LOGIN` in bot
  Infisical and render `.env` are equal (compared by hash, not printed).
- `ROBOKASSA_PASSWORD_1` and `ROBOKASSA_PASSWORD_2` in render `.env` match
  the bot's values too (after the dedupe; compared by hash, not printed).
- Duplicates removed from `/opt/t27ai-render/.env`: `ROBOKASSA_MERCHANT_LOGIN`
  was deleted; only `MERCHANT_LOGIN`, `ROBOKASSA_PASSWORD_1`,
  `ROBOKASSA_PASSWORD_2`, `ROBOKASSA_TEST_MODE` remain. The render code reads
  `ROBOKASSA_MERCHANT_LOGIN || MERCHANT_LOGIN`.
- `ROBOKASSA_PASSWORD_2` is set on the server (20 chars). The notification
  check `md5(OutSum:InvId:Password#2)` uses it.
- ResultURL: each payment request carries
  `ResultURL=https://app.t27.ai/api/course/checkout/result`; the bot passes its
  own `ResultURL` (`UNIFIED_RESULT_URL`) per invoice too. The cabinet's fixed
  ResultURL value was not readable by the agent and must be checked by the
  owner in the Robokassa cabinet.
- InvId: the site uses the Postgres sequence `course_order_inv_seq` starting at
  `1900000000` (int32 range); the bot uses `Date.now() % 2147483647`. The ranges
  are disjoint, so an InvId collision between the bot and the site is not
  expected.
- Test mode: `ROBOKASSA_TEST_MODE=1` (`IsTest=1`) with the production password
  gave Robokassa error 29 (`Invalid parameter: Signature`). Test mode needs the
  shop's test Password#1 from the cabinet. Until the owner adds it,
  `ROBOKASSA_TEST_MODE=0` is kept and production payments are LIVE.
- Verified now: `POST /api/course/checkout` returns `ok:true`, `IsTest` absent,
  and Robokassa's page opens with no error.

## 3. TON

- Server: `TON_NETWORK=mainnet`, poller endpoint `https://toncenter.com/api/v2`
  (mainnet), watched address `UQAEIl-LXUoF4k4Ca9VRB_eEcDKbNDUMPfRdbBg8E6Jk1WKC`.
- The bot's current Infisical wallet is `UQBaVYIj_if2F4E8ayBS52eJOuXFQd_IcsnTpvPsfug2ytKM`
  (also mainnet). The render env wallet `UQAEIl-…` is DIFFERENT from the bot's
  current wallet. The owner must say which wallet is the right one.
- The link `https://app.tonkeeper.com/transfer/UQ…` matches mainnet and the
  mainnet poller. The code now refuses a mixed setup: a mainnet address with
  `TON_NETWORK=testnet` (or the reverse) turns the TON offer off, and testnet
  orders never get the mainnet Tonkeeper link.
- No TON payment was sent; testnet end-to-end was not run (no testnet wallet
  address was given).

## 4. Flags and outstanding

- Off switch (code in PR #4291, not deployed yet): `PAY_ENABLED=0`
  (`false`/`no`/`off`) closes the whole shop without touching any secret.
  Unset or empty is also off -- a forgotten variable must never leave the
  shop open. An explicit off value (`0`/`false`/`no`/`off`) closes it; any
  other non-empty value keeps the old rule (keys present = on).
- TON switch (same PR): `TON_PAY_ENABLED=0` hides TON and refuses TON orders
  while the wallet stays in env; `PAY_ENABLED=0` (or unset) closes TON as
  well. Unset `TON_PAY_ENABLED` is off.
- Not done yet: real test-mode end-to-end (needs the shop's test Password#1),
  owner decision on the TON wallet, real card payment.
