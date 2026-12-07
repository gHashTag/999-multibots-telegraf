// Binding test for the deploy gate spec (corpus id automation/deploy-gate).
// Order: owner 2026-12-07, "speed up the deploys, find the bottleneck,
// rewrite the deploy scripts on .t27".
// Every `it` title below is copied verbatim from a `test` in
// deploy-gate.t27; the vectors mirror the spec asserts one for one, so a
// spec/body contradiction cannot hide (the confirm-gate lesson).
// The "host binding" describe then checks the verdict runner, the shell
// executors and the workflow against the same contract.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './deploy-gate.gen'
import * as LOGIC from './deploy-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec deploy-gate.t27', () => {
  it('a context missing any required file is not ready', () => {
    expect(LOGIC.contextReady(false, true, true, true)).toBe(false)
    expect(LOGIC.contextReady(true, false, true, true)).toBe(false)
    expect(LOGIC.contextReady(true, true, false, true)).toBe(false)
    expect(LOGIC.contextReady(true, true, true, false)).toBe(false)
    expect(LOGIC.contextReady(true, true, true, true)).toBe(true)
  })

  it('a gate that was never run does not pass, whatever its value', () => {
    expect(LOGIC.gatePassed(false, true)).toBe(false)
    expect(LOGIC.gatePassed(false, false)).toBe(false)
    expect(LOGIC.gatePassed(true, true)).toBe(true)
    expect(LOGIC.gatePassed(true, false)).toBe(false)
  })

  it('an image is deployable only when both the sha tag and the local tag exist', () => {
    expect(LOGIC.imageTagged(false, true, true)).toBe(false)
    expect(LOGIC.imageTagged(true, false, true)).toBe(false)
    expect(LOGIC.imageTagged(true, true, false)).toBe(false)
    expect(LOGIC.imageTagged(true, true, true)).toBe(true)
  })

  it('ship happens in exactly one vector and every missing piece names its stage', () => {
    expect(LOGIC.shipStage(true, true, true, true, true, true)).toBe(
      SPEC.STAGE_SHIPPED
    )
    expect(LOGIC.shipStage(false, true, true, true, true, true)).toBe(
      SPEC.STAGE_CONTEXT_INCOMPLETE
    )
    expect(LOGIC.shipStage(true, false, true, true, true, true)).toBe(
      SPEC.STAGE_BUILD_FAILED
    )
    expect(LOGIC.shipStage(true, true, false, true, true, true)).toBe(
      SPEC.STAGE_HEALTH_GATE_FAILED
    )
    expect(LOGIC.shipStage(true, true, true, false, true, true)).toBe(
      SPEC.STAGE_HEALTH_GATE_FAILED
    )
    expect(LOGIC.shipStage(true, true, true, true, false, true)).toBe(
      SPEC.STAGE_SMOKE_FAILED
    )
    expect(LOGIC.shipStage(true, true, true, true, true, false)).toBe(
      SPEC.STAGE_SMOKE_FAILED
    )
    expect(LOGIC.shipStage(false, false, false, false, false, false)).toBe(
      SPEC.STAGE_CONTEXT_INCOMPLETE
    )
  })

  it('a failed gate with a kept previous image requires the rollback', () => {
    expect(LOGIC.rollbackRequired(false, true, true, true, true)).toBe(true)
    expect(LOGIC.rollbackRequired(true, false, true, true, true)).toBe(true)
    expect(LOGIC.rollbackRequired(true, true, false, true, true)).toBe(true)
    expect(LOGIC.rollbackRequired(true, true, true, false, true)).toBe(true)
    expect(LOGIC.rollbackRequired(true, true, true, true, true)).toBe(false)
    expect(LOGIC.rollbackRequired(false, true, true, true, false)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the deploy scripts carry the spec gates', () => {
  // t27-plumbing: the contract lives in deploy-gate.logic.ts; these greps
  // only prove the shell glue did not lose a gate the spec pins.
  const verdictRunner = host('deployment/ci-bridge/deploy-gate.mjs')
  const botScript = host('bin/helpers/deploy-bot.sh')
  const editorScript = host('bin/helpers/deploy-editor.sh')
  const contextScript = host('bin/helpers/deploy-context.py')
  const workflow = host('.github/workflows/vps-deploy.yml')

  it('the verdict runner judges by the compiled spec and fails closed', () => {
    expect(verdictRunner).toContain('./spec/deploy-gate.logic.ts')
    expect(verdictRunner).toContain('LOGIC.shipStage')
    expect(verdictRunner).toContain('LOGIC.rollbackRequired')
    expect(verdictRunner).toMatch(/process\.exit\(/)
    // An absent flag is a probe that never ran: the runner treats it as a
    // failure (given=false), never as a pass.
    expect(verdictRunner).toContain('!== null')
  })

  it('the bot deploy ships a slim context, tags by sha and gates on health', () => {
    expect(botScript).toContain('deploy-context.py')
    expect(botScript).toContain('-t "t27ai-bot:$SHA"')
    expect(botScript).toContain('-t t27ai-bot:local')
    expect(botScript).toContain('systemctl restart t27ai-bot')
    // The health gate is a loop that fails loud, never a single curl.
    expect(botScript).toContain('curl -sf http://127.0.0.1:8092/health')
    expect(botScript).toMatch(/for i in/)
    // The verdict comes from the compiled spec, not from the shell.
    expect(botScript).toContain('deploy-gate.mjs')
    expect(botScript).toContain('FACTS')
    // The CI speed path: a saved image is loaded, not rebuilt on the host.
    expect(botScript).toContain('docker load -i')
    // The ENOSPC lesson: no deploy under 2 GB free, shipped tars and old
    // images are cleaned, the menu-button probe retries (Telegram lag).
    expect(botScript).toContain('DISK GUARD')
    expect(botScript).toContain('rm -f "/root/deploy-bot-$SHA.tar.gz"')
    expect(botScript).toContain('TRIES')
  })

  it('the slim context refuses to build without the required files', () => {
    for (const required of [
      'Dockerfile',
      'package.json',
      'package-lock.json',
      'scripts/install-hooks.cjs',
      'src/index.ts',
      'src/navigation/config/miniApp.config.ts',
      'tsconfig.json',
    ]) {
      expect(contextScript).toContain(`"${required}"`)
    }
    expect(contextScript).toContain('deploy-context: filter would drop')
  })

  it('the editor deploy recreates the container and answers a smoke check', () => {
    expect(editorScript).toContain('vite build')
    expect(editorScript).toContain(
      'docker run -d --name t27ai-editor --restart unless-stopped'
    )
    // The smoke check names the served bundle; empty output fails the deploy.
    expect(editorScript).toContain('BUNDLE=')
    expect(editorScript).toContain('--smoke-value')
    // The previous dist tar stays on the VPS: the rollback path.
    expect(editorScript).toContain('t27ai-editor-$SHA.tar.gz')
    expect(editorScript).toContain('deploy-gate.mjs')
  })

  it('CI runs both deploys behind one concurrency group with ssh secrets', () => {
    expect(workflow).toContain('group: vps-deploy')
    expect(workflow).toContain('cancel-in-progress: false')
    expect(workflow).toContain('secrets.VPS_SSH_KEY')
    expect(workflow).toContain('secrets.VPS_SSH_HOST')
    expect(workflow).toContain('deploy-bot.sh')
    expect(workflow).toContain('deploy-editor.sh')
    // The bottleneck the owner ordered removed: CI builds the bot image, the
    // VPS only loads it (no npm installs on the loaded host).
    expect(workflow).toContain('docker save')
    expect(workflow).toContain('DEPLOY_PREBUILT')
  })
})
