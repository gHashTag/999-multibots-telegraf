# Setting Robokassa up so the shop can work

Measured on the branch `fix/pay-link-player`, head `0081ae61d`. No secret value appears here —
only names, lengths and shapes.

## 1. What the code needs to answer `on: true`

`checkoutConfig()` (`render/src/agent/course-checkout.ts`) is on when **all four** are present:

| Env name                                                    | Fallback         | Server today (names/lengths only) |
| ----------------------------------------------------------- | ---------------- | --------------------------------- |
| `ROBOKASSA_MERCHANT_LOGIN`                                  | `MERCHANT_LOGIN` | `MERCHANT_LOGIN`, 13 chars        |
| `ROBOKASSA_PASSWORD_1`                                      | —                | present, 21 chars                 |
| `ROBOKASSA_PASSWORD_2`                                      | —                | present, 21 chars                 |
| `SESSION_SIGNING_KEY` (course keys; **must be ≥ 32 chars**) | —                | present, 65 chars                 |

Probe run on the branch (dummy values, not the server's):

```
on: true | test: true | login: probe-login
signature is 32 hex uppercase: true
base starts login:sum:invId: true
base ends with Password#1: true
short signing key -> on: false
no ROBOKASSA_TEST_MODE -> on/test: [ true, false ]
```

Two facts worth reading twice:

- With the **current** server env, the shop turns **on** as soon as the route is deployed — in
  **production** mode (`IsTest` not sent), i.e. real charges. To stay in test mode the server must
  have `ROBOKASSA_TEST_MODE=1`.
- `ROBOKASSA_TEST_MODE` does not gate the shop; it only chooses test vs production. Missing =
  production.

Since 2027-01-02 the shop has one word for the mode, `PAY_MODE` (`off` | `sandbox` | `live`,
fail-closed), and `sandbox` is what puts `IsTest=1` on the pay URL. The old switches are mapped
onto the same rule by `specs/automation/payment-sandbox.t27`. Full table and the owner's part:
`docs/owner/PAY_MODE_SANDBOX_2027-01-02.md`.

## 2. What is missing for the shop to answer at all

The route exists on the branch and is dispatched:

```
render-server.ts:129  import { isCheckoutPath, handleCheckout } from './src/agent/course-checkout'
render-server.ts:9048 if (isCheckoutPath(req.url?.split('?')[0] || '')) {
```

The live container runs the image built **Dec 27** (`30179cba376c`), whose `render-server.ts`
contains `grep -c isCheckoutPath` = **0**. That is why `https://app.t27.ai/api/course/checkout`
answers 404. A restart changes nothing; only an image rebuild ships the route. The branch is not
merged (`#4282` is a draft), so shipping it is a merge+deploy decision for the owner, not for the
agent.

## 3. Paths Robokassa must be able to reach

Signed into every payment request by the code (so the merchant cabinet must allow the ResultUrl
from the request):

```
POST https://app.t27.ai/api/course/checkout/result   ResultUrl2 - the notification the code verifies
GET  https://app.t27.ai/api/course/checkout/return    SuccessUrl2/FailUrl2 - the shopper's browser
GET  https://app.t27.ai/api/course/checkout/order     the site polls: pending | paid (+key)
```

Signature rules the code implements: payment `md5(login:OutSum:InvId[:Receipt:ResultUrl2:SuccessUrl2:method:FailUrl2:method]):Password#1`,
notification `md5(OutSum:InvId:Password#2)`, test mode `IsTest=1`.

## 4. Owner's checklist (merchant cabinet and money — the owner's zone)

1. Cabinet: signature **on**, and the option to pass ResultUrl/SuccessUrl in the request
   (the code signs them per order, so the cabinet's fixed URL must not override them).
2. Confirm the login in the cabinet equals the login in `MERCHANT_LOGIN` on the server.
3. Decide the mode for the first live run: test (`ROBOKASSA_TEST_MODE=1`, `IsTest=1`) or
   production (no test flag). Test mode needs the account in test mode on Robokassa's side.
4. Currency: `OutSum` is sent in the account's currency; the price shown in the app is RUB for
   the rouble path.
5. Payout/refund settings, contract, taxes — the owner, not the agent.

## 5. The order of actions that makes "it works" verifiable

1. Owner names a reader for `#4282` (a person distinct from the author) → review → merge.
2. Owner's "yes" for the env line for the chosen mode (`ROBOKASSA_TEST_MODE=1` for test mode).
3. Rebuild with the project's deploy script (`.git/t27-deploy.env` names the branch; the script
   builds in `~/.cache/t27-deploy/src`, logs to `.git/t27-deploy.log`, rolls the container back on
   failure), `systemctl restart t27ai-render`, health check `curl http://127.0.0.1:8080/health`.
4. Proof, in this order: `GET /api/course/checkout?lang=ru` → `on:true`; `POST` an order → a
   Robokassa URL with `IsTest=1`; pay it in test mode; the notification arrives →
   `GET /api/course/checkout/order` says `paid` and one key; a repeated notification with the same
   `InvId` mints nothing.
5. Only after that is "Robokassa works" a true sentence. Until then it is "covered by tests".
