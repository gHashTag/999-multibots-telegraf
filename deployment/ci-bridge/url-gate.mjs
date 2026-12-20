/**
 * THE URL VERDICT, JUDGED BY THE COMPILED SPEC -- NOT BY THE SHELL.
 *
 * Spec: automation/url-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic. Twice on 2026-12-07 the Mini App feed died because a
 * built bundle carried dead hosts (SERVICE_ENDPOINTS defaults pointing at
 * the dead platform/fly.dev hosts of the 2026-12-07 incident). This runner is the
 * gate the deploy scripts call AFTER the artifact exists: the shell only
 * greps the facts (dead-host hits over every .js asset, unvetted hosts,
 * scan coverage, the pinned URL), this file hands them to the spec's own
 * verdict and exits on its answer. Nothing here decides.
 *
 *   node url-gate.mjs --dead-hits=0 --unknown-hits=0 --units-total=66 \
 *        --units-checked=66 --pinned-is-origin=1 --url-https=1
 *
 * A fact that is ABSENT is a probe that never ran and is refused before
 * the spec is asked: fail closed. Exit 0 only for VERDICT_SHIP; every
 * other verdict prints its name and exits 1, and the calling script's
 * set -e turns that into a dead deploy before the tar leaves the runner.
 */
import * as LOGIC from './spec/url-gate.logic.ts'
import * as SPEC from './spec/url-gate.gen.ts'

// t27-plumbing: verdict names are presentation for the compiled VERDICT_* codes.
const VERDICT_NAMES = {
  [SPEC.VERDICT_SHIP]: 'ship',
  [SPEC.VERDICT_DEAD_HOST]: 'dead-host',
  [SPEC.VERDICT_UNKNOWN_HOST]: 'unknown-host',
  [SPEC.VERDICT_SCAN_INCOMPLETE]: 'scan-incomplete',
  [SPEC.VERDICT_URL_POLICY]: 'url-policy',
}

const fact = name => {
  // Facts arrive as --name=<value> single tokens; an absent flag is a probe
  // that never ran, which refuses (fail closed) without calling the spec.
  const tok = process.argv.find(a => a.startsWith(`--${name}=`))
  if (tok === undefined) {
    console.error(`url-gate: missing fact --${name}; refusing (fail closed)`)
    process.exit(1)
  }
  return tok.slice(name.length + 3)
}
const count = name => {
  const raw = fact(name)
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 0) {
    console.error(`url-gate: --${name}=${raw} is not a whole count; refusing`)
    process.exit(1)
  }
  return n
}
const bool = name => fact(name) === '1'

const deadHits = count('dead-hits')
const unknownHits = count('unknown-hits')
const unitsTotal = count('units-total')
const unitsChecked = count('units-checked')
const pinnedIsOrigin = bool('pinned-is-origin')
const urlHttps = bool('url-https')

const code = LOGIC.verdict(
  deadHits,
  unknownHits,
  unitsTotal,
  unitsChecked,
  pinnedIsOrigin,
  urlHttps
)
const name = VERDICT_NAMES[code] ?? 'unknown'
console.log(
  `URL-GATE verdict=${name} dead=${deadHits} unknown=${unknownHits} ` +
    `units=${unitsChecked}/${unitsTotal} ` +
    `pinned-origin=${pinnedIsOrigin ? 1 : 0} https=${urlHttps ? 1 : 0}`
)
process.exit(code === SPEC.VERDICT_SHIP ? 0 : 1)
