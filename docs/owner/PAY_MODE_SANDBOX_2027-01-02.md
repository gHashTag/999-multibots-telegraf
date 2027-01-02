# The shop's mode word: `PAY_MODE` (sandbox, live, off)

Written 2027-01-02 for the owner's ORDER "payments: the sandbox". No secret value appears here —
only names, shapes and what was measured.

The law lives in `specs/automation/payment-sandbox.t27` (gHashTag/t27 #14526). The host imports
it: `render/src/agent/pay-mode.ts` reads the env, `render/src/agent/course-checkout.ts` and
`course-checkout-ton.ts` mark the rails, `player/src/pages/Pay.tsx` shows the mark. Numbers and
words are generated from the spec
(`render/src/spec/payment-sandbox.gen.ts`, `payment-sandbox.logic.ts`), never retyped.

## 1. The word

| `PAY_MODE`    | What the shop does                                                                    |
| ------------- | ------------------------------------------------------------------------------------- |
| `sandbox`     | the whole road, test money                                                            |
| `live`        | the whole road, real money                                                            |
| `off`         | nothing is offered, nothing is charged                                                |
| anything else | **off** — an empty word, `Live`, `prod`, a trailing space: all of them close the shop |

Before the word there were two switches, and they are still honoured, mapped by the same spec:

```
PAY_ENABLED off/absent            -> off
PAY_ENABLED on  + ROBOKASSA_TEST_MODE=1 -> sandbox
PAY_ENABLED on  + no test flag          -> live      (the fact #4282 measured: an absent
                                                        test flag meant PRODUCTION)
```

A written `PAY_MODE` wins over both. Servers that predate the word keep the old behaviour
exactly, so a deploy of this change does not switch anything by itself.

## 2. What each rail does in sandbox (measured, not assumed)

| Rail    | Sandbox                                                          | Live        |
| ------- | ---------------------------------------------------------------- | ----------- |
| Roubles | the signed pay URL carries `IsTest=1`                            | no `IsTest` |
| TON     | the net is `testnet` (`toncenter.com/api/v2`, `0Q`/`kQ` address) | `mainnet`   |
| Stars   | **not offered**                                                  | offered     |

The Stars row is the measured one: **Telegram has no test payment.** Bot API 7.0 removed
`sendInvoice`'s `test` parameter, and `createInvoiceLink` never had one
(core.telegram.org/bots/api, checked 2027-01-02). A rail that can only take real stars must not
stand on a screen the owner switched to test, so in sandbox the pay screen hides it and the
cashier refuses to mint an invoice (`PAY_MODE не live`).

The TON rail refuses a wallet of the other net instead of quietly moving it: a live mode with a
testnet wallet answers `off`, a sandbox mode with a mainnet wallet answers `off`. An order keeps
the net it was made on in its own row (`ton_net`), so it is read where it was made.

## 3. What the owner sees

- The order row carries `sandbox = true` for its whole life (`course_order.sandbox`).
- The paid notice in the owner's chat begins with the mark:
  `SANDBOX: Course checkout: a***n@mail.ru paid 1290 RUB on t27.ai for "club"`. A live notice
  says nothing of the kind.
- The pay screen shows the line "Sandbox: this shop runs on test money…" and no Stars button.
- A marked order is never revenue (the spec's `revenue_counts`). Measured 2027-01-02: no query
  outside the checkout reads `course_order`, so nothing else counts it today.

## 4. Where it stands today (measured on the box, 2027-01-02)

| Where                              | What answers                                             | How it was made                                                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| production `app.t27.ai`            | `"mode":"live"` — real money, no `IsTest`, Stars offered | `PAY_MODE=live` written in `/opt/t27ai-render/.env` (the owner's choice), image rebuilt from main `f76588f1b` (`/opt/t27ai-render/build-render-20270102-161546.log`) |
| the sandbox stand `staging.t27.ai` | `"mode":"sandbox"` — test money                          | its own container `t27ai-render-sandbox` (127.0.0.1:8089, its own env file), its own Caddy site with `tls internal`, no DNS record yet                               |

**The env is per container, not per server** — measured with `docker inspect`: `t27ai-render` carries the
payment words, `t27ai-editor` carries none of them, the player is static. So the sandbox is a second
container beside production, and no client link leads to it. One env line on the production container
is the whole shop for every client; that is why the stand exists.

**The rouble rail was walked on the stand, end to end** (2027-01-02, from the box):

- `POST /api/course/checkout` → order row `sandbox = true`, the pay URL carries
  `IsTest=1`, `MerchantLogin=test_…`, `ResultURL=https://staging.t27.ai/api/course/checkout/result`;
- the cash desk's answer (`OutSum:InvId:SignatureValue`, Password#2 of the stand) → `OK1900000019`,
  the row went `paid`, the club key was minted, `sandbox` stayed `true`;
- only the walked rows were marked, and they were removed after the walk (`source='walk'`, 2 rows),
  so the ledger holds no test rows.

The paid notice itself leaves no trace in the journal: `notifyOwner` swallows its failures by design
("a failed message never fails the payment"). The `SANDBOX: ` prefix is proved by the tests
(`render/src/agent/a-sandbox-marks-the-payments-and-live-does-not.test.ts`); the place to see it is
the owner's own chat.

A merge into main does not reach the render container by itself: its image is built **on the VPS**
from the copied tree at `/opt/t27ai-render/src`. `bin/helpers/ship-render.sh` sends the source, builds
`t27ai-render:new`, keeps `prev-<time>` as the way back, restarts and checks `/health`;
`bin/helpers/staging-sandbox.sh` makes the stand (its env, unit and site, all with backups).

## 5. Owner's part (cabinet and money — the owner's zone)

1. Robokassa: the merchant account must be in test mode on Robokassa's side for `IsTest=1` to be
   accepted; `ROBOKASSA_TEST_MODE` is not needed once `PAY_MODE=sandbox` is written.
2. TON: a testnet wallet is a separate address (`0Q…`/`kQ…`) with its own
   `TON_NETWORK=testnet` — the sandbox rail will not use a mainnet wallet.
3. Stars stays what it is: real money only, live mode only.
4. Writing `PAY_MODE` on the server is the owner's act (it is a line in the env, not a code
   change); the app and the rails follow the word.

## 6. Evidence of this change

- Spec: gHashTag/t27 #14526, `t27c test-report` — 8 tests, 8 pass.
- Host: `render/src/spec/payment-sandbox.test.ts` (the spec's vectors against the compiled
  bodies and the env reading) and `render/src/agent/a-sandbox-marks-the-payments-and-live-does-not.test.ts`
  (URL, order row, notice, nets, the Stars cashier) — 22 tests.
- The whole payment surface in the render: 389 tests green (checkout, TON, club, invoices, tokens).
- Mutants: 10 of 10 killed on the render rails (`render/src/spec/payment-sandbox.mutants.json`),
  3 of 3 on the pay screen (`player/src/pages/Pay.sandbox.mutants.json`).
- Player: the sandbox screen test, the flag test and the dictionary parity — 23 tests green.
