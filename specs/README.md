# specs/ — byte-exact mirrors of gHashTag/t27 specs not yet bindable

Mirror of `gHashTag/t27` `specs/functions/` and `specs/automation/` specs that
this repo lists as debt in `scripts/t27-specs.json` but cannot vendor into a
host `specDir` (`src/spec/`, `deployment/ci-bridge/spec/`, …) yet.

Why not there: `scripts/check-t27-specs.mjs` holds every vendored spec to the
bound-spec laws (`//`-comment header naming `specs/<path>.t27` on line 2,
`module <kind>::<id> {`, braced `test` blocks with asserts, a `t27c gen-ts`
module beside it, a binding test, a host import). The `specs/functions/`
cards use the `;`-comment card format (`module fn_<id>;`, no test blocks) and
most `specs/automation/` ops specs keep unbraced tests, so a byte-exact copy
breaks those laws. Byte-exact is the point of a mirror, so they live here,
outside the checked specDirs, with the path recorded in the manifest's
`"mirrored"` (bytes compared against the t27 checkout on sync).

- Source of truth: `gHashTag/t27` `specs/<kind>/<id>.t27` — edit there, then
  re-copy here byte-exact (`cmp` must stay silent).
- `functions/` — 33 Inngest function cards (see their README in t27).
- `automation/` — 8 ops specs: agent-conversations, browser-pod-restart,
  browser-sign-in, claim-guard-bar, crm-client-ownership,
  inngest-functions-status, inngest-probe-suite, leela-agent-link.
- `crons/` specs are mirrored separately; not kept here.

Binding one for real means bringing the spec itself to the bound-spec laws in
gHashTag/t27 first (header format, braced tests), then vendoring via
`apps/vibee-editor/render/scripts/sync-t27-spec.mjs` and removing the id from
`unbound`. Specs cited from tracked code (11 of the 41, e.g.
`functions/render-job-run` in `src/__tests__/render/`) must stay listed in
`unbound` until then: the checker's `cited` law insists.
