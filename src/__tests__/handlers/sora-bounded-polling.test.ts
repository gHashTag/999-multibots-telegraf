/**
 * #4179 — Sora bounded polling fallback.
 *
 * Before: the Sora branch of monitorVideoGeneration returned immediately
 * ("skipping polling, waiting for webhook"). A lost kie-ai webhook left the
 * user staring at 'the video will be sent automatically' FOREVER — no
 * timeout, no fallback.
 *
 * After: Sora polls as a bounded fallback (15 min budget) while the webhook
 * remains the PRIMARY delivery. Contract measured here:
 * - run-1: sora video ready via poll -> delivered once;
 * - run-2: a failed status CHECK is not a failed JOB for sora -> no error
 *   edit, polling continues;
 * - run-3: sora timeout edit mentions the delayed webhook and does NOT
 *   delete session fields (the webhook still needs them);
 * - run-4: non-Sora timeout keeps the old behavior, session cleaned.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('@/services/generateTextToVideo', () => ({
  checkVideoGenerationStatus: vi.fn(),
}))
vi.mock('@/core/supabase/updateUserBalance', () => ({
  updateUserBalance: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/helpers/centralizedLanguage', () => ({
  isRussianFromState: vi.fn().mockReturnValue(false),
}))
vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}))

import { checkVideoGenerationStatus } from '@/services/generateTextToVideo'
import { monitorVideoGeneration } from '@/handlers/handleTextToVideoDirect'

const statusMock = vi.mocked(checkVideoGenerationStatus)

function makeCtx(modelId: string) {
  const editMessageText = vi.fn().mockResolvedValue(undefined)
  const replyWithVideo = vi.fn().mockResolvedValue(undefined)
  return {
    session: {
      videoModelId: modelId,
      videoJobId: 'job-1',
      videoPrompt: 'p',
      videoDuration: 10,
      videoMessageId: 42,
    },
    from: { id: 1 },
    chat: { id: 777 },
    telegram: { editMessageText },
    editMessageText,
    replyWithVideo,
  } as any
}

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
}

describe('sora bounded polling fallback (#4179)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    statusMock.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('run-1: sora video ready via fallback poll -> delivered', async () => {
    statusMock.mockResolvedValue({ success: true, videoUrl: 'http://v' } as any)
    const ctx = makeCtx('sora-2')
    await monitorVideoGeneration(ctx, 'job-1', 42)
    await advance(5000)
    expect(ctx.replyWithVideo).toHaveBeenCalledTimes(1)
    expect(statusMock).toHaveBeenCalledWith('job-1', false)
  })

  it('run-2: failed status check is NOT a failed sora job — no error edit, keeps polling', async () => {
    statusMock.mockResolvedValue({
      success: false,
      error: 'job not found yet',
    } as any)
    const ctx = makeCtx('sora-2-pro')
    await monitorVideoGeneration(ctx, 'job-2', 42)
    await advance(10000) // two ticks
    expect(ctx.editMessageText).not.toHaveBeenCalled()
    expect(statusMock).toHaveBeenCalledTimes(2)
    statusMock.mockResolvedValue({
      success: true,
      videoUrl: 'http://late',
    } as any)
    await advance(5000)
    expect(ctx.replyWithVideo).toHaveBeenCalledTimes(1)
  })

  it('run-3: sora timeout edit mentions the webhook, session fields SURVIVE', async () => {
    statusMock.mockResolvedValue({ success: true } as any) // generating...
    const ctx = makeCtx('sora-2')
    await monitorVideoGeneration(ctx, 'job-1', 42)
    await advance(180 * 5000)
    const timeoutEdit = ctx.editMessageText.mock.calls.find(
      ([, , , text]) =>
        typeof text === 'string' && text.includes('Generation is taking longer')
    )
    expect(timeoutEdit).toBeTruthy()
    expect(ctx.session.videoJobId).toBe('job-1')
    expect(ctx.session.videoModelId).toBe('sora-2')
  })

  it('run-4: non-sora timeout keeps old behavior and CLEANS the session', async () => {
    statusMock.mockResolvedValue({ success: true } as any)
    const ctx = makeCtx('veo3_fast')
    await monitorVideoGeneration(ctx, 'job-1', 42)
    await advance(60 * 5000)
    const timeoutEdit = ctx.editMessageText.mock.calls.find(
      ([, , , text]) =>
        typeof text === 'string' && text.includes('took too long')
    )
    expect(timeoutEdit).toBeTruthy()
    expect(ctx.session.videoJobId).toBeUndefined()
  })
})
