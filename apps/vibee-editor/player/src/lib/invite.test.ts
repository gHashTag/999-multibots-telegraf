import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => vi.fn())
vi.mock('@/lib/apiFetch', () => ({ apiFetch: api }))
vi.mock('@/config', () => ({ API_BASE: '' }))
import { claimInvite, rememberInvite } from './invite'

describe('whose link brought this person', () => {
  beforeEach(() => {
    localStorage.clear()
    api.mockReset()
  })
  it('comes in the start parameter or on the web, and the first one stays', async () => {
    expect(rememberInvite('ref_abcdefgh', '')).toBe('abcdefgh')
    expect(rememberInvite(null, '?ref=zzzzzzzz')).toBe('zzzzzzzz')
    api.mockResolvedValue({ claim: 'counted' })
    await claimInvite()
    expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ code: 'abcdefgh' })
    await claimInvite()
    expect(api).toHaveBeenCalledTimes(1)
  })
  it('a door of a bot and a broken code are not a link', async () => {
    expect(rememberInvite('in_givel', '?ref=1%27')).toBeNull()
    await claimInvite()
    expect(api).not.toHaveBeenCalled()
  })
  it('an unanswered call waits for the next opening', async () => {
    rememberInvite('ref_abcdefgh', '')
    api.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({})
    await claimInvite()
    await claimInvite()
    expect(api).toHaveBeenCalledTimes(2)
  })
})
