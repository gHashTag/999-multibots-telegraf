import { describe, it, expect } from 'vitest'
import {
  findStuckTasks,
  noticeIsRu,
  stuckUserText,
  stuckAdminLine,
  STUCK_AFTER_MS,
  WatchdogTask,
} from '@/inngest_app/functions/render/watchdogCore'

const NOW = 1_800_000_000_000

const task = (over: Partial<WatchdogTask> = {}): WatchdogTask => ({
  jobId: 'job-1',
  chatId: 42,
  modelId: 'sora-2',
  botName: 'bot_a',
  createdAt: NOW - STUCK_AFTER_MS - 1000,
  ...over,
})

describe('render job watchdog core (#4178)', () => {
  it('run-1: a task older than the budget is stuck', () => {
    expect(findStuckTasks([task()], NOW)).toHaveLength(1)
  })

  it('run-2: a fresh task is not stuck', () => {
    expect(
      findStuckTasks([task({ createdAt: NOW - 60_000 })], NOW)
    ).toHaveLength(0)
  })

  it('run-3: a notified jobId is never picked twice', () => {
    const notified = new Set(['job-1'])
    expect(findStuckTasks([task()], NOW, notified)).toHaveLength(0)
  })

  it('run-4: a task without createdAt is skipped (refuse-to-guess)', () => {
    expect(findStuckTasks([task({ createdAt: undefined })], NOW)).toHaveLength(
      0
    )
  })

  it('run-5: user copy promises a refund only via support, no mint claim', () => {
    const ru = stuckUserText(true)
    expect(ru.includes('звёзды вернём')).toBe(true)
    expect(ru.includes('в течение часа')).toBe(true)
    expect(stuckUserText(false).includes('refund your stars')).toBe(true)
  })

  it('run-6: admin line carries jobId, model and age', () => {
    const line = stuckAdminLine(task(), NOW)
    expect(line.includes('job-1')).toBe(true)
    expect(line.includes('sora-2')).toBe(true)
    expect(line.includes('~30m')).toBe(true)
  })

  it('the notice follows the language the task was submitted in; unknown stays RU', () => {
    expect(noticeIsRu({ isRu: true })).toBe(true)
    expect(noticeIsRu({ isRu: false })).toBe(false)
    expect(noticeIsRu({})).toBe(true)
    expect(noticeIsRu({ isRu: undefined })).toBe(true)
    expect(stuckUserText(true).includes('звёзды вернём')).toBe(true)
    expect(stuckUserText(false).includes('refund your stars')).toBe(true)
  })
})
