# PAY_PAGES_WELCOME_STYLE screenshots

Visual PR for the /pay funnel. Payment logic is unchanged.

Each state is captured at 390x844 and 1280x900 from the local `vite preview`
build of `apps/vibee-editor/player`. The browser answered
`/api/course/checkout`, `/api/course/checkout/order` and `/api/club/status`
with fixed fixtures for the state; no live order or payment was made.
Tall shots hide the fixed tab bar and pin the action at the end; the phone
viewport shot (`offer-390-viewport.png`) keeps the real tab bar and sticky
action.

States: offer, offer with TON off, email step, TON waiting, success, expired,
error, closed, already paid, loading, load error.
