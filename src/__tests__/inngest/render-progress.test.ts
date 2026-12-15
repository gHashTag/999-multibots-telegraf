import { describe, it, expect, vi, beforeEach } from 'vitest'

const editMessageText = vi.fn()
const getBotByNameMock = vi.fn()

vi.mock('@/core/bot', () => ({
  getBotByName: (...args: unknown[]) => getBotByNameMock(...args),
}))

import {
  editProgressFromEvent,
  extractProgressTarget,
} from '@/inngest_app/functions/render/progress'

describe('render progress heartbeat (#4177)', () => {
  beforeEach(() => {
    editMessageText.mockReset()
    getBotByNameMock.mockReset()
    getBotByNameMock.mockResolvedValue({
      bot: { telegram: { editMessageText } },
    })
    editMessageText.mockResolvedValue(undefined)
  })

  it('run-1: no progress fields in the event -> NO edit, NO bot lookup (refuse-to-guess)', async () => {
    const attempted = await editProgressFromEvent({ job_id: 'j1' }, 'stage')
    expect(attempted).toBe(false)
    expect(getBotByNameMock).not.toHaveBeenCalled()
    expect(editMessageText).not.toHaveBeenCalled()
  })

  it('run-2: null event data -> no-op', async () => {
    expect(await editProgressFromEvent(null, 'stage')).toBe(false)
    expect(editMessageText).not.toHaveBeenCalled()
  })

  it('run-3: with a target, edits the wizard placeholder with elapsed minutes', async () => {
    const tenMinAgo = Date.now() - 10 * 60 * 1000
    const event = {
      progress_chat_id: 42,
      progress_message_id: 777,
      progress_started_at: tenMinAgo,
      bot_name: 'my_bot',
    }
    const attempted = await editProgressFromEvent(event, 'final render')
    expect(attempted).toBe(true)
    expect(getBotByNameMock).toHaveBeenCalledWith('my_bot')
    expect(editMessageText).toHaveBeenCalledTimes(1)
    const [chatId, messageId, , text] = editMessageText.mock.calls[0]
    expect(chatId).toBe(42)
    expect(messageId).toBe(777)
    expect(text).toContain('final render')
    expect(text).toContain('~10')
  })

  it('run-4: missing started_at still edits (minutes clamped from now)', async () => {
    const attempted = await editProgressFromEvent(
      { progress_chat_id: '42', progress_message_id: 1 },
      'stage'
    )
    expect(attempted).toBe(true)
    expect(editMessageText).toHaveBeenCalledWith(
      '42',
      1,
      undefined,
      expect.stringContaining('stage')
    )
  })

  it('run-5: a heartbeat failure NEVER breaks the paid pipeline', async () => {
    editMessageText.mockRejectedValue(new Error('message not modified'))
    const attempted = await editProgressFromEvent(
      { progress_chat_id: 42, progress_message_id: 1 },
      'stage'
    )
    expect(attempted).toBe(true) // attempted, swallowed
  })

  it('run-6: no bot found -> no edit, no throw', async () => {
    getBotByNameMock.mockResolvedValue({ bot: null })
    expect(
      await editProgressFromEvent(
        { progress_chat_id: 42, progress_message_id: 1 },
        'stage'
      )
    ).toBe(false)
    expect(editMessageText).not.toHaveBeenCalled()
  })

  it('run-7: extractProgressTarget validates field types', () => {
    expect(extractProgressTarget({})).toBeNull()
    expect(
      extractProgressTarget({ progress_chat_id: 1, progress_message_id: 'x' })
    ).toBeNull()
    expect(
      extractProgressTarget({ progress_chat_id: 1, progress_message_id: 2 })
    ).toMatchObject({ chatId: 1, messageId: 2 })
  })
})
