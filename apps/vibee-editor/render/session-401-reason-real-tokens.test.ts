import { describe, it, expect } from 'vitest'
import { identityWithReason } from './src/agent/routes'
import { signAccessToken, revokeNow, setRevokedSessions } from './session'
import { ACCESS_TTL_SECONDS } from './session'

describe('identityWithReason with real tokens', () => {
  const sessionId = 'test-session'
  const telegramId = '123456789'
  const deviceKeyThumbprint = 'test-device'

  beforeEach(() => {
    // Setup environment for testing
    process.env.SESSION_SIGNING_KEY =
      'a-very-long-test-signing-key-with-more-than-32-characters'
    setRevokedSessions([])
  })

  it('should return expired reason for token with past exp', () => {
    // Create token with expired timestamp
    const pastTime = Math.floor(Date.now() / 1000) - 4000 // 4000ms ago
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

  it('should return revoked reason for revoked session', () => {
    // Create valid token
    const validTime = Math.floor(Date.now() / 1000)
    const token = signAccessToken({
      telegramId,
      sessionId,
      deviceKeyThumbprint,
      now: validTime,
    })

    // Revoke the session
    revokeNow(sessionId)

    const mockReq = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    }

    const result = identityWithReason(mockReq as any, null)
    expect(result).toEqual({ reason: 'revoked' })
  })

  it('should return valid identity for correct token', () => {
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

  it('should return malformed reason for invalid token format', () => {
    const mockReq = {
      headers: {
        authorization: 'Bearer invalid_token',
      },
    }

    const result = identityWithReason(mockReq as any, null)
    expect(result).toEqual({ reason: 'malformed' })
  })
})
