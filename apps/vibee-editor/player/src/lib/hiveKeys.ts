import { API_BASE } from '@/config'
import { apiFetch, type ApiError } from '@/lib/apiFetch'

/** What the render says about a stored key. Never the key itself. */
export interface HiveKey {
  provider: 'nvidia' | 'zai' | 'kie'
  mask: string
  state: 'unchecked' | 'ok' | 'refused' | 'unreachable'
  enabled: boolean
  createdAt: string | null
  checkedAt: string | null
}

export interface HiveKeyAccount {
  keys: HiveKey[]
  providers: { id: HiveKey['provider']; label: string }[]
}

const KEYS = `${API_BASE}/api/hive/keys`
const keyUrl = (provider: HiveKey['provider']) =>
  `${KEYS}/${encodeURIComponent(provider)}`

export function loadHiveKeys(signal: AbortSignal): Promise<HiveKeyAccount> {
  return apiFetch(KEYS, { signal, cache: 'no-store', credentials: 'omit' })
}

/** Adds a key, or replaces the provider's one. */
export function addHiveKey(
  input: { provider: HiveKey['provider']; apiKey: string },
  signal: AbortSignal
): Promise<{ key: HiveKey }> {
  return apiFetch(KEYS, {
    method: 'POST',
    credentials: 'omit',
    body: JSON.stringify(input),
    signal,
  })
}

export function changeHiveKey(
  provider: HiveKey['provider'],
  action: 'check' | 'enable' | 'disable',
  signal: AbortSignal
): Promise<{ key: HiveKey }> {
  return apiFetch(`${keyUrl(provider)}/${action}`, {
    method: 'POST',
    credentials: 'omit',
    body: '{}',
    signal,
  })
}

export function deleteHiveKey(
  provider: HiveKey['provider'],
  signal: AbortSignal
): Promise<{ deleted: string }> {
  return apiFetch(keyUrl(provider), {
    method: 'DELETE',
    credentials: 'omit',
    signal,
  })
}

/** Never render a server response, request body, or secret echoed upstream. */
export function hiveKeyError(error: unknown): string {
  const status = (error as Partial<ApiError> | null)?.status
  if (status === 401) return 'hiveAccount.error.signin'
  if (status === 404) return 'hiveAccount.error.gone'
  if (status === 409) return 'hiveAccount.error.unreadable'
  if (status === 503) return 'hiveAccount.error.setup'
  if (status === 400) return 'hiveAccount.error.input'
  return 'hiveAccount.error.network'
}
