/**
 * THE DEPLOY VERDICT, JUDGED BY THE COMPILED SPEC -- NOT BY THE SHELL.
 *
 * Spec: automation/deploy-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic; the deploy scripts gather the facts and this runner calls
 * the spec's own ship_stage and rollback_required. Nothing here decides:
 * argv parsing, stage-name printing and the exit code are the whole file.
 *
 *   node deploy-gate.mjs --context=1 --built=1 --gate=1 --gate-value=1 \
 *        --smoke=1 --smoke-value=1 --previous-kept=1
 *
 * A flag that is ABSENT means the probe never ran (given=false), which the
 * spec collapses to a failure: an unexecuted health check is not a green
 * check. Exit 0 only for STAGE_SHIPPED with no rollback required; any other
 * stage prints its name and, when the previous image is kept, the rollback
 * order, and exits 1.
 */
import * as LOGIC from './spec/deploy-gate.logic.ts'
import * as SPEC from './spec/deploy-gate.gen.ts'

// t27-plumbing: stage names are presentation for the compiled STAGE_* codes.
const STAGE_NAMES = {
  [SPEC.STAGE_SHIPPED]: 'shipped',
  [SPEC.STAGE_CONTEXT_INCOMPLETE]: 'context-incomplete',
  [SPEC.STAGE_BUILD_FAILED]: 'build-failed',
  [SPEC.STAGE_HEALTH_GATE_FAILED]: 'health-gate-failed',
  [SPEC.STAGE_SMOKE_FAILED]: 'smoke-failed',
}

const flag = name => {
  // Facts arrive as --name=1 / --name=0 single tokens; an absent flag is a
  // probe that never ran (null -> given=false -> the spec fails it closed).
  const tok = process.argv.find(a => a.startsWith(`--${name}=`))
  if (tok === undefined) return null
  return tok.slice(name.length + 3) === '1'
}

const context = flag('context')
const built = flag('built')
const gateGiven = flag('gate') !== null
const gateValue = flag('gate') === true
const smokeGiven = flag('smoke') !== null
const smokeValue = flag('smoke') === true
const previousKept = flag('previous-kept') === true

const stage = LOGIC.shipStage(
  context === true,
  built === true,
  gateGiven,
  gateValue,
  smokeGiven,
  smokeValue
)
const rollback = LOGIC.rollbackRequired(
  gateGiven,
  gateValue,
  smokeGiven,
  smokeValue,
  previousKept
)

console.log(
  `DEPLOY-GATE stage=${STAGE_NAMES[stage]} rollback=${rollback ? 'required' : 'no'}`
)
process.exit(stage === SPEC.STAGE_SHIPPED && !rollback ? 0 : 1)
