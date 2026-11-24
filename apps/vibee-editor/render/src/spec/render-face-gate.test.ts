/**
 * Spec render-face-gate.t27 (automation::render_face_gate, vendored
 * 2026-11-23): every test block of the spec run against the compiled logic
 * the host calls, then the host wiring. The incident this closes: the lipsync
 * route charged and started a paid job from any picture, and a broken
 * detector read as "no objection". Here a detector error is UNAVAILABLE, a
 * known no-face is FAIL, and neither can end a paid job without the caller
 * recording acceptUnverified.
 */
import { describe, expect, it } from 'vitest'
import * as SPEC from './render-face-gate.gen'
import {
  artifactPublishable,
  gateStatus,
  gateVerified,
  redrawOwed,
  renderMayProceed,
} from './render-face-gate.logic'
import {
  checkStillFace,
  readYesNo,
  stillShowsAFace,
  type FaceAsk,
} from '../agent/still-face'
import {
  decideFaceGate,
  faceArtifactPublishable,
  faceGateNote,
  faceRedrawOwed,
  FAIL,
  NOT_APPLICABLE,
  PASS,
  UNAVAILABLE,
} from '../agent/face-gate'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('spec render-face-gate.t27: the four statuses', () => {
  it('four statuses, one decision table', () => {
    expect(gateStatus(true, true, true)).toBe(PASS)
    expect(gateStatus(true, false, true)).toBe(FAIL)
    expect(gateStatus(false, true, true)).toBe(UNAVAILABLE)
    expect(gateStatus(true, true, false)).toBe(NOT_APPLICABLE)
  })

  it('the detector ran: its word decides', () => {
    expect(gateStatus(true, true, true)).toBe(PASS)
    expect(gateStatus(true, false, true)).toBe(FAIL)
  })

  it('an unavailable detector never passes as success', () => {
    expect(gateStatus(false, false, true)).toBe(UNAVAILABLE)
    expect(gateStatus(false, true, true)).toBe(UNAVAILABLE)
  })

  it('NOT_APPLICABLE comes only from a job that needs no face', () => {
    expect(gateStatus(true, true, false)).toBe(NOT_APPLICABLE)
    expect(gateStatus(true, false, false)).toBe(NOT_APPLICABLE)
    expect(gateStatus(false, false, false)).toBe(NOT_APPLICABLE)
  })
})

describe('spec render-face-gate.t27: what each status permits', () => {
  it('only PASS was verified', () => {
    expect(gateVerified(PASS)).toBe(true)
    expect(gateVerified(FAIL)).toBe(false)
    expect(gateVerified(UNAVAILABLE)).toBe(false)
    expect(gateVerified(NOT_APPLICABLE)).toBe(false)
  })

  it('FAIL never proceeds, even when the caller accepts unverified work', () => {
    expect(renderMayProceed(UNAVAILABLE, false)).toBe(false)
    expect(renderMayProceed(UNAVAILABLE, true)).toBe(true)
    expect(renderMayProceed(FAIL, true)).toBe(false)
    expect(renderMayProceed(FAIL, false)).toBe(false)
    expect(renderMayProceed(PASS, false)).toBe(true)
    expect(renderMayProceed(NOT_APPLICABLE, false)).toBe(true)
  })

  it('unverified media cannot be publishable', () => {
    expect(artifactPublishable(true, PASS)).toBe(true)
    expect(artifactPublishable(true, UNAVAILABLE)).toBe(false)
    expect(artifactPublishable(true, FAIL)).toBe(false)
    // Fail closed: "this gate never judged it" is not a verified verdict.
    expect(artifactPublishable(true, NOT_APPLICABLE)).toBe(false)
    expect(artifactPublishable(false, PASS)).toBe(false)
  })

  it('a media QA pass plus a verified gate makes an artifact publishable', () => {
    expect(artifactPublishable(true, PASS)).toBe(true)
  })

  it('one redraw for a clear no-face, none otherwise', () => {
    expect(redrawOwed(FAIL, false)).toBe(true)
    expect(redrawOwed(FAIL, true)).toBe(false)
    expect(redrawOwed(PASS, false)).toBe(false)
    expect(redrawOwed(UNAVAILABLE, false)).toBe(false)
    expect(redrawOwed(NOT_APPLICABLE, false)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
    expect(SPEC.TALKING_HEAD_REQUIRES_FACE).toBe(true)
    expect(SPEC.REDRAW_BUDGET).toBe(1)
  })
})

describe('the tri-state detector answers the gate, not a null', () => {
  const face: FaceAsk = async () => 'YES'
  const empty: FaceAsk = async () => 'NO'
  const down: FaceAsk = async () => {
    throw new Error('vision 503')
  }
  const noise: FaceAsk = async () => 'cannot tell'

  it('YES and NO ran', async () => {
    expect(await checkStillFace('https://example.com/a.png', face)).toEqual({
      ran: true,
      found: true,
    })
    expect(await checkStillFace('https://example.com/a.png', empty)).toEqual({
      ran: true,
      found: false,
    })
  })

  it('an error and a mush answer did not run', async () => {
    expect(await checkStillFace('https://example.com/a.png', down)).toEqual({
      ran: false,
      found: false,
      reason: 'detector-error:vision 503',
    })
    expect(await checkStillFace('https://example.com/a.png', noise)).toEqual({
      ran: false,
      found: false,
      reason: 'ambiguous-answer',
    })
  })

  it('vision switched off is UNAVAILABLE, not a pass', async () => {
    expect(await checkStillFace('https://example.com/a.png', null)).toEqual({
      ran: false,
      found: false,
      reason: 'vision-not-configured',
    })
  })

  it('the legacy boolean still reads null when the detector could not run', async () => {
    expect(await stillShowsAFace('https://example.com/a.png', face)).toBe(true)
    expect(await stillShowsAFace('https://example.com/a.png', empty)).toBe(
      false
    )
    expect(await stillShowsAFace('https://example.com/a.png', down)).toBeNull()
    expect(await stillShowsAFace('https://example.com/a.png', null)).toBeNull()
    expect(readYesNo(' yes ')).toBe(true)
    expect(readYesNo('NO')).toBe(false)
    // "NOPE" is not a NO: the regex needs a word boundary after NO.
    expect(readYesNo('NOPE')).toBeNull()
    expect(readYesNo('maybe')).toBeNull()
  })

  it('the host decision: a broken detector proceeds only when accepted', () => {
    expect(
      decideFaceGate({ detectorRan: true, faceFound: true, faceRequired: true })
    ).toEqual({
      status: PASS,
      mayProceed: true,
      verified: true,
    })
    expect(
      decideFaceGate({
        detectorRan: true,
        faceFound: false,
        faceRequired: true,
      })
    ).toEqual({ status: FAIL, mayProceed: false, verified: false })
    const broken = decideFaceGate({
      detectorRan: false,
      faceFound: false,
      faceRequired: true,
    })
    expect(broken.status).toBe(UNAVAILABLE)
    expect(broken.mayProceed).toBe(false)
    expect(
      decideFaceGate({
        detectorRan: false,
        faceFound: false,
        faceRequired: true,
        acceptUnverified: true,
      }).mayProceed
    ).toBe(true)
  })

  it('the job note says which status travelled with it', () => {
    expect(
      faceGateNote({ status: PASS, mayProceed: true, verified: true })
    ).toBe('faceGate=PASS')
    expect(
      faceGateNote({ status: UNAVAILABLE, mayProceed: true, verified: false })
    ).toBe('faceGate=UNAVAILABLE (unverified, accepted)')
    expect(faceArtifactPublishable(true, FAIL)).toBe(false)
    expect(faceRedrawOwed(FAIL, false)).toBe(true)
  })
})

describe('the lipsync route is wired to the gate before it bills', () => {
  const server = readFileSync(
    join(__dirname, '..', '..', 'render-server.ts'),
    'utf8'
  )
  const route = (() => {
    const at = server.indexOf("'/api/generate/lipsync'")
    expect(at).toBeGreaterThan(-1)
    return server.slice(at, at + 9000)
  })()

  it('the gate runs on the picture before the job and the charge exist', () => {
    const gate = route.indexOf('decideFaceGate(')
    // The job may be created directly or attached to an idempotent one.
    const jobAt = ["startJob('lipsync'", 'startOrAttachJob(']
      .map(anchor => route.indexOf(anchor))
      .filter(at => at > -1)
    const charge = route.indexOf('chargeMiniAppUser(')
    expect(gate).toBeGreaterThan(-1)
    expect(jobAt.length).toBeGreaterThan(0)
    const job = Math.min(...jobAt)
    expect(job).toBeGreaterThan(gate)
    expect(charge).toBeGreaterThan(job)
  })

  it('a detector error can be charged only through accept_unverified', () => {
    expect(route).toMatch(/checkStillFace\(/)
    expect(route).toMatch(/faceRequired: true/)
    expect(route).toMatch(/acceptUnverified: accept_unverified === true/)
    expect(route).toMatch(/face_gate_fail/)
    expect(route).toMatch(/face_gate_unavailable/)
  })

  it('the job row carries the gate note', () => {
    expect(route).toMatch(/faceGate = faceGateNote\(faceGateDecision\)/)
  })
})
