/**
 * The digital passport, client side. The server (render/src/passport) decides
 * the status, the steps and what is public; this file asks and hands over.
 */
import { API_BASE } from '@/config'
import { apiFetch, authHeaders, type ApiError } from '@/lib/apiFetch'
import { ensureFreshSession } from '@/lib/appSession'
import { isTelegram } from '@/lib/telegram'
import type {
  PassportStatus,
  PassportStep,
  PassportStepState,
} from '../../../packages/vibee-atoms/src/digital-passport'

export type ConsentKind = 'voice' | 'face'
export type AnyConsent = ConsentKind | 'voiceover'

export interface Passport {
  number: string
  token: string
  issued_at: string
  status: PassportStatus
  paused: boolean
  name: string
  username: string | null
  is_public: boolean
  show_face: boolean
  show_voice: boolean
  photo: 'face' | 'avatar' | null
  has_avatar: boolean
  steps: Array<{
    id: PassportStep
    state: PassportStepState
    at: string | null
  }>
  soul: string | null
  voice_cloned: boolean
  consents: Array<{
    kind: AnyConsent
    scope: string
    granted_at: string
    revoked_at: string | null
  }>
}

export interface PublicPassport {
  number: string
  name: string
  username: string | null
  status: PassportStatus
  issued_at: string
  face: boolean
  voice: boolean
}

export interface PassportAnswer {
  admin: boolean
  passport: Passport
}

const base = `${API_BASE}/api/passport`

const ask = (path: string, init?: RequestInit) =>
  apiFetch<PassportAnswer>(`${base}${path}`, init)

export const loadPassport = () => ask('')

export const saveSettings = (
  s: Partial<
    Pick<Passport, 'paused' | 'is_public' | 'show_face' | 'show_voice'>
  >
) => ask('/settings', { method: 'PUT', body: JSON.stringify(s) })

export const giveConsent = (kind: ConsentKind) =>
  ask(`/consent?kind=${kind}`, { method: 'POST' })

export const withdrawConsent = (kind: AnyConsent) =>
  ask(`/consent?kind=${kind}`, { method: 'DELETE' })

export const uploadFile = (kind: ConsentKind, file: Blob) =>
  ask(`/file?kind=${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })

export const takeTelegramPhoto = () =>
  ask('/face-from-telegram', { method: 'POST' })

export const deleteStep = (id: PassportStep) =>
  ask(`/step?id=${id}`, { method: 'DELETE' })

export const deletePassport = () =>
  apiFetch(`${base}?confirm=erase`, { method: 'DELETE' })

/** Owner-only bytes. An <img> cannot carry a signature, so they are fetched. */
async function ownBlob(path: string): Promise<Blob> {
  await ensureFreshSession()
  const res = await fetch(`${base}${path}`, { headers: authHeaders() })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`) as ApiError
    err.status = res.status
    throw err
  }
  return res.blob()
}

export const loadFile = (kind: 'avatar' | 'face' | 'voice') =>
  ownBlob(`/file?kind=${kind}`)

export const loadExport = () => ownBlob('/export')

export const loadPublicPassport = async (token: string) => {
  const res = await fetch(`${base}/public/${encodeURIComponent(token)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return ((await res.json()) as { passport: PublicPassport }).passport
}

export const publicFileUrl = (token: string, kind: ConsentKind) =>
  `${base}/public/${encodeURIComponent(token)}/${kind}`

export const publicPageUrl = (token: string) =>
  `${window.location.origin}/passport/p/${token}`

/**
 * Hand a file to the person. Telegram's own window ignores `<a download>`, so
 * there the system share sheet takes it when the platform has one.
 */
export async function saveBlob(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type })
  if (isTelegram() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      // Closing the sheet is an answer, not a failure.
      if ((e as Error).name !== 'AbortError') throw e
    }
    return
  }
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 10_000)
}
