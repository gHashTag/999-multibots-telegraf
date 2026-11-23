/**
 * The face gate (spec automation/render-face-gate.t27): a face gate is a
 * decision, not a hope. The detector may answer; only the gate decides what
 * the render service does next.
 *
 * Four statuses, one decision table, compiled from the spec:
 *   PASS          -- the detector ran and saw a face.
 *   FAIL          -- the detector ran and saw no face (a known no-face input
 *                    never starts a paid job).
 *   UNAVAILABLE   -- the detector could not produce a verdict (off, down,
 *                    error, ambiguous). Not a pass: renders only when the
 *                    caller records acceptUnverified, and the artifact stays
 *                    unverified (never publishable).
 *   NOT_APPLICABLE -- the job type says it needs no face; only an explicit
 *                    job property can produce it, never an error.
 */
import {
  FAIL,
  NOT_APPLICABLE,
  PASS,
  UNAVAILABLE,
} from '../spec/render-face-gate.gen'
import {
  artifactPublishable,
  gateStatus,
  gateVerified,
  redrawOwed,
  renderMayProceed,
} from '../spec/render-face-gate.logic'

export { FAIL, NOT_APPLICABLE, PASS, UNAVAILABLE }

export type FaceGateStatus =
  | typeof PASS
  | typeof FAIL
  | typeof UNAVAILABLE
  | typeof NOT_APPLICABLE

export interface FaceGateInput {
  /** The detector ran and answered a definitive YES/NO (checkStillFace). */
  detectorRan: boolean
  /** The verdict; only meaningful when detectorRan. */
  faceFound: boolean
  /** Does this job type need a face? Declared by the job, not derived from an error. */
  faceRequired: boolean
  /** Recorded choice to render despite an unavailable detector. */
  acceptUnverified?: boolean
}

export interface FaceGateDecision {
  status: FaceGateStatus
  mayProceed: boolean
  verified: boolean
}

export function decideFaceGate(input: FaceGateInput): FaceGateDecision {
  const status = gateStatus(
    input.detectorRan,
    input.faceFound,
    input.faceRequired
  ) as FaceGateStatus
  return {
    status,
    mayProceed: renderMayProceed(status, input.acceptUnverified === true),
    verified: gateVerified(status),
  }
}

export function faceArtifactPublishable(
  mediaQaPassed: boolean,
  status: FaceGateStatus
): boolean {
  return artifactPublishable(mediaQaPassed, status)
}

export function faceRedrawOwed(
  status: FaceGateStatus,
  redrew: boolean
): boolean {
  return redrawOwed(status, redrew)
}

/** A short note for the job row and the webhook: the gate's own words. */
export function faceGateNote(decision: FaceGateDecision): string {
  const flag =
    decision.mayProceed && !decision.verified ? ' (unverified, accepted)' : ''
  return `faceGate=${decision.status}${flag}`
}
