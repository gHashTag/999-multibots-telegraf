import { describe, it, expect, beforeEach } from 'vitest'
import { identityWithSource, identityWithReason } from './routes'
import { signAccessToken, setRevokedSessions } from '../../session'

describe('Identity functions behavior unchanged', () => {
  const sessionId = 'test-session'
  const telegramId = '900000012'
  const deviceKeyThumbprint = 'test-device'

  beforeEach(() => {
    // Setup environment for testing
    process.env.SESSION_SIGNING_KEY =
      'a-very-long-test-signing-key-with-more-than-32-characters'
    setRevokedSessions([])
  })

  it('identityWithSource should return user ID for valid Bearer token', () => {
    // Create valid token
    const validTime = Math.floor(Date.now() / 1000)
    const token = signAccessToken({
      telegramId,
      sessionId,
      deviceKeyThumbprint,
      now: validTime,
    })

    const mockReq = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    }

    const result = identityWithSource(mockReq as any, null)
    expect(result).toEqual({ id: telegramId, source: 'session' })
  })

  it('identityWithSource should return null for invalid token', () => {
    const mockReq = {
      headers: {
        authorization: 'Bearer invalid_token',
      },
    }

    const result = identityWithSource(mockReq as any, null)
    expect(result).toBe(null)
  })

  it('identityWithReason should return user ID for valid token', () => {
    // Create valid token
    const validTime = Math.floor(Date.now() / 1000)
    const token = signAccessToken({
      telegramId,
      sessionId,
      deviceKeyThumbprint,
      now: validTime,
    })

    const mockReq = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    }

    const result = identityWithReason(mockReq as any, null)
    expect(result).toBe(telegramId)
  })

  it('identityWithReason should return reason for expired token', () => {
    // Create expired token
    const pastTime = Math.floor(Date.now() / 1000) - 4000
    const token = signAccessToken({
      telegramId,
      sessionId,
      deviceKeyThumbprint,
      now: pastTime,
    })

    const mockReq = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    }

    const result = identityWithReason(mockReq as any, null)
    expect(result).toEqual({ reason: 'expired' })
  })
})
