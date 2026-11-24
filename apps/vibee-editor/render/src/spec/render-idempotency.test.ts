import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'

import * as SPEC from './render-idempotency.gen'
import {
  chargesNewWork,
  idempotentJob,
  publishShouldSend,
  reuseDecision,
} from './render-idempotency.logic'
import {
  decideReuse,
  jobKeyComposite,
  MAX_PUBLISH_ATTEMPTS,
} from '../agent/idempotency'
import {
  failJob,
  finishJob,
  getJob,
  getJobByIdempotencyKey,
  startOrAttachJob,
  _resetJobs,
} from '../../generate-jobs'

const jobsSrc = readFileSync(
  new URL('../../generate-jobs.ts', import.meta.url),
  'utf8'
)
const serverSrc = readFileSync(
  new URL('../../render-server.ts', import.meta.url),
  'utf8'
)

describe('render-idempotency (spec vectors against the host)', () => {
  beforeEach(() => {
    _resetJobs()
  })

  it('a key needs an owner and at least one input', () => {
    expect(idempotentJob('lipsync', 'tg1', 'img', 'aud')).toBe(true)
    expect(idempotentJob('lipsync', '', 'img', 'aud')).toBe(false)
    expect(idempotentJob('', 'tg1', 'img', 'aud')).toBe(false)
    expect(idempotentJob('lipsync', 'tg1', '', '')).toBe(false)
    expect(idempotentJob('video', 'tg1', 'a sunset over the sea', '')).toBe(
      true
    )
    expect(idempotentJob('video', 'tg1', '', 'a sunset over the sea')).toBe(
      true
    )
    // The host key follows the same rule and never stores the raw inputs.
    expect(jobKeyComposite('lipsync', '', 'img', 'aud')).toBe('')
    expect(jobKeyComposite('', 'tg1', 'img', 'aud')).toBe('')
    expect(jobKeyComposite('lipsync', 'tg1', '', '')).toBe('')
    const key = jobKeyComposite('lipsync', 'tg1', 'img', 'aud')
    expect(key).toMatch(/^idem-[0-9a-f]{32}$/)
    expect(jobKeyComposite('lipsync', 'tg1', 'img', 'aud')).toBe(key)
    expect(jobKeyComposite('lipsync', 'tg2', 'img', 'aud')).not.toBe(key)
    expect(jobKeyComposite('lipsync', 'tg1', 'img2', 'aud')).not.toBe(key)
    expect(jobKeyComposite('lipsync', 'tg1', 'img', 'aud2')).not.toBe(key)
    expect(key).not.toContain('img')
    expect(key).not.toContain('tg1')
  })

  it('one decision table for reuse', () => {
    expect(reuseDecision(false, 'running')).toBe(SPEC.CREATE_NEW)
    expect(reuseDecision(false, 'done')).toBe(SPEC.CREATE_NEW)
    expect(reuseDecision(true, 'running')).toBe(SPEC.ATTACH_RUNNING)
    expect(reuseDecision(true, 'done')).toBe(SPEC.REUSE_DONE)
    expect(reuseDecision(true, 'failed')).toBe(SPEC.CREATE_NEW)
    expect(reuseDecision(true, '')).toBe(SPEC.CREATE_NEW)
    // The host wrapper feeds the same table from a nullable job record.
    expect(decideReuse(undefined)).toBe(SPEC.CREATE_NEW)
    expect(decideReuse({ state: 'running' })).toBe(SPEC.ATTACH_RUNNING)
    expect(decideReuse({ state: 'done' })).toBe(SPEC.REUSE_DONE)
    expect(decideReuse({ state: 'failed' })).toBe(SPEC.CREATE_NEW)
    expect(decideReuse({ state: '' })).toBe(SPEC.CREATE_NEW)
  })

  it('only new work is charged', () => {
    expect(chargesNewWork(SPEC.CREATE_NEW)).toBe(true)
    expect(chargesNewWork(SPEC.ATTACH_RUNNING)).toBe(false)
    expect(chargesNewWork(SPEC.REUSE_DONE)).toBe(false)
    expect(chargesNewWork(decideReuse(undefined))).toBe(true)
    expect(chargesNewWork(decideReuse({ state: 'running' }))).toBe(false)
    expect(chargesNewWork(decideReuse({ state: 'done' }))).toBe(false)
    expect(chargesNewWork(decideReuse({ state: 'failed' }))).toBe(true)
  })

  it('publish stops after delivery or the last attempt', () => {
    expect(publishShouldSend(true, 0, SPEC.MAX_PUBLISH_ATTEMPTS)).toBe(false)
    expect(publishShouldSend(false, 0, SPEC.MAX_PUBLISH_ATTEMPTS)).toBe(true)
    expect(publishShouldSend(false, 2, SPEC.MAX_PUBLISH_ATTEMPTS)).toBe(true)
    expect(publishShouldSend(false, 3, SPEC.MAX_PUBLISH_ATTEMPTS)).toBe(false)
    expect(publishShouldSend(false, 4, SPEC.MAX_PUBLISH_ATTEMPTS)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
    expect(SPEC.MAX_PUBLISH_ATTEMPTS).toBe(3)
    expect(MAX_PUBLISH_ATTEMPTS).toBe(3)
  })

  it('two identical requests attach to one job; different inputs do not', () => {
    const key = jobKeyComposite('lipsync', 'tg1', 'img-a', 'aud-b')
    const first = startOrAttachJob('lipsync', 'tg1', 'img-a', key)
    expect(first.reused).toBe(false)
    expect(getJob(first.job.id)?.idempotencyKey).toBe(key)
    const second = startOrAttachJob('lipsync', 'tg1', 'img-a', key)
    expect(second.reused).toBe(true)
    expect(second.job.id).toBe(first.job.id)
    const other = startOrAttachJob(
      'lipsync',
      'tg1',
      'img-c',
      jobKeyComposite('lipsync', 'tg1', 'img-c', 'aud-b')
    )
    expect(other.reused).toBe(false)
    expect(other.job.id).not.toBe(first.job.id)
  })

  it('a done job is reused, a failed one starts fresh', async () => {
    const key = jobKeyComposite('lipsync', 'tg1', 'img', 'aud')
    const { job } = startOrAttachJob('lipsync', 'tg1', 'img', key)
    finishJob(job.id, 'https://example.test/result.mp4', 'kie')
    const existing = await getJobByIdempotencyKey('lipsync', 'tg1', key)
    expect(existing?.id).toBe(job.id)
    expect(existing?.state).toBe('done')
    expect(decideReuse(existing)).toBe(SPEC.REUSE_DONE)
    expect(chargesNewWork(decideReuse(existing))).toBe(false)
    // A failed job is honest about having produced nothing: its lookup is
    // empty and its repeat starts a new job under the same key.
    const failKey = jobKeyComposite('lipsync', 'tg1', 'img2', 'aud2')
    const doomed = startOrAttachJob('lipsync', 'tg1', 'img2', failKey).job
    failJob(doomed.id, 'provider down', 'provider_error')
    expect(
      await getJobByIdempotencyKey('lipsync', 'tg1', failKey)
    ).toBeUndefined()
    const again = startOrAttachJob('lipsync', 'tg1', 'img2', failKey)
    expect(again.reused).toBe(false)
    expect(again.job.id).not.toBe(doomed.id)
  })

  it('an unowned caller has no key and is never deduped', async () => {
    expect(
      await getJobByIdempotencyKey('lipsync', '', 'idem-x')
    ).toBeUndefined()
    const a = startOrAttachJob('lipsync', '', 'img', '')
    const b = startOrAttachJob('lipsync', '', 'img', '')
    expect(a.reused).toBe(false)
    expect(b.reused).toBe(false)
    expect(b.job.id).not.toBe(a.job.id)
    expect(getJob(a.job.id)?.idempotencyKey).toBeUndefined()
  })

  it('the host wires the lookup before the job and the charge', () => {
    expect(jobsSrc).toContain('idempotencyKey')
    expect(jobsSrc).toContain('idempotency_key')
    expect(jobsSrc).toContain("state <> 'failed'")
    // The paid path: key composed, durable lookup, THEN attach, THEN charge.
    // The attach call's own line carries a cyrillic-ok marker, so the anchor
    // is the call itself, not the shape of its argument list.
    const route = serverSrc.indexOf('startOrAttachJob(')
    expect(route).toBeGreaterThan(-1)
    expect(serverSrc.slice(route, route + 400)).toContain("'lipsync'")
    const keyLine = serverSrc.indexOf('jobKeyComposite(')
    expect(keyLine).toBeGreaterThan(-1)
    const dedup = serverSrc.indexOf('getJobByIdempotencyKey(')
    expect(dedup).toBeGreaterThan(-1)
    expect(keyLine).toBeLessThan(dedup)
    expect(dedup).toBeLessThan(route)
    const charge = serverSrc.indexOf('chargeMiniAppUser(', route)
    expect(charge).toBeGreaterThan(route)
    // Publish budget comes from the spec constant, not a hand-written 3.
    expect(serverSrc).toContain('const maxRetries = MAX_PUBLISH_ATTEMPTS')
  })
})
