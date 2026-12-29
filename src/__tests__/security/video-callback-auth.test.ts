/**
 * The public callback rejects unsigned requests and unknown task ids.
 *
 * Regression: any POST to /api/video-callback used to get 202, and direct
 * sending was blocked only by a check inside the generic handler. These tests
 * drive the real routes: 401 without a token, 404 with a valid token and an
 * unknown task_id, and 202 on the separate health path without processing.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/callbackToken', () => ({
  verifyCallbackToken: (_telegramId: string, token: string) =>
    token === 'valid-token',
  buildCallbackToken: () => 'valid-token',
}))

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}))

vi.mock('@/services/video-task-store', () => ({
  videoTaskStore: { getTask: vi.fn(() => null) },
}))

vi.mock('@/core/supabase', () => ({
  getUserLanguageFromDB: vi.fn(async () => 'ru'),
  supabase: { from: vi.fn() },
}))

vi.mock('@/helpers/pulse', () => ({
  sendMediaToPulse: vi.fn(async () => true),
}))

vi.mock('@/core/lipsync/async-lipsync-manager', () => ({
  asyncLipSyncManager: { completeJobByTaskId: vi.fn(async () => false) },
}))

import router from '@/api_server/routes/kie-ai-webhook.routes'
import { videoTaskStore } from '@/services/video-task-store'

/** Last handler of the real route (after the middleware). */
function handlerFor(path: string): (req: any, res: any) => Promise<void> {
  const layer = (router as any).stack.find(
    (l: any) => l.route?.path === path && l.route?.methods?.post
  )
  if (!layer) throw new Error(`POST ${path} is not mounted`)
  const stack = layer.route.stack
  return stack[stack.length - 1].handle
}

const makeRes = () => {
  const res: any = {
    code: 0,
    status(code: number) {
      this.code = code
      return this
    },
    json: vi.fn(),
  }
  return res
}

const post = (
  path: string,
  body: unknown,
  query: Record<string, string> = {}
) => {
  const req = {
    params: path.startsWith('/video-callback/')
      ? { telegramId: path.split('/')[2] }
      : {},
    query,
    body,
    headers: {},
  }
  const res = makeRes()
  return { req, res }
}

describe('public video-callback: auth and task id', () => {
  beforeEach(() => {
    vi.mocked(videoTaskStore.getTask).mockReturnValue(null as any)
  })

  it('without a token — 401, not 202', async () => {
    const { req, res } = post('/video-callback/144022504', {
      taskId: 'fake-task',
      data: { taskId: 'fake-task', state: 'completed' },
    })
    await handlerFor('/video-callback/:telegramId')(req, res)
    expect(res.code).toBe(401)
    expect(res.json).toHaveBeenCalledWith({ error: 'invalid callback token' })
    expect(videoTaskStore.getTask).not.toHaveBeenCalled()
  })

  it('with a valid token and an unknown task_id — 404', async () => {
    const { req, res } = post(
      '/video-callback/144022504',
      {
        taskId: 'fake-task',
        data: { taskId: 'fake-task', state: 'completed' },
      },
      { cb: 'valid-token' }
    )
    await handlerFor('/video-callback/:telegramId')(req, res)
    expect(res.code).toBe(404)
    expect(res.json).toHaveBeenCalledWith({ error: 'unknown task' })
    expect(videoTaskStore.getTask).toHaveBeenCalledWith('fake-task')
  })

  it('health path returns 202 without processing or store access', async () => {
    const { req, res } = post('/video-callback/health', {
      test: true,
      source: 'startup-health-check',
    })
    await handlerFor('/video-callback/health')(req, res)
    expect(res.code).toBe(202)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }))
    expect(videoTaskStore.getTask).not.toHaveBeenCalled()
  })
})
