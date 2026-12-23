import { describe, it, expect } from 'vitest'
import { handleBrowser } from './routes'
import type { BrowserDeps } from './routes'

describe('handleBrowser with reason', () => {
  const mockDeps: BrowserDeps = {
    getPool: async () => Promise.resolve({ query: async () => ({ rows: [] }) } as any),
    identity: () => null,
    driver: null,
    newToken: () => 'test-token',
    actor: () => 'person',
  }

  it('should return 401 with reason when identity returns reason object', async () => {
    const depsWithReason = {
      ...mockDeps,
      identity: () => ({ reason: 'expired' })
    }

    const mockReq = {
      url: '/api/browser/session',
      method: 'GET',
    }

    const result = await handleBrowser(mockReq, depsWithReason)
    
    expect(result.status).toBe(401)
    expect(result.body).toEqual({
      ok: false,
      reason: 'expired',
      error: 'нужна подпись, сессия приложения или ключ агента',
    })
  })

  it('should return 401 without reason when identity returns null', async () => {
    const depsWithNull = {
      ...mockDeps,
      identity: () => null
    }

    const mockReq = {
      url: '/api/browser/session',
      method: 'GET',
    }

    const result = await handleBrowser(mockReq, depsWithNull)
    
    expect(result.status).toBe(401)
    expect(result.body).toEqual({
      ok: false,
      error: 'нужна подпись, сессия приложения или ключ агента',
    })
    expect(result.body).not.toHaveProperty('reason')
  })

  it('should not return 401 when identity returns string', async () => {
    const depsWithString = {
      ...mockDeps,
      identity: () => 'test-user',
      // Add a mock driver
      driver: {
        createProfile: async () => 'profile-id',
        connect: async () => {},
        screenshot: async () => Buffer.from(''),
        navigate: async () => {},
        evaluate: async () => {},
        inject: async () => {},
        click: async () => {},
        input: async () => {},
        select: async () => {},
        wait: async () => {},
        scroll: async () => {},
        start: async () => {},
        stop: async () => {},
      } as any
    }

    const mockReq = {
      url: '/api/browser/session',
      method: 'GET',
    }

    const result = await handleBrowser(mockReq, depsWithString)
    
    // Should not be 401 since identity is valid
    expect(result.status).not.toBe(401)
  })
})