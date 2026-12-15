import { describe, it, expect } from 'vitest'
import {
  findStuckTasks,
  noticeIsRu,
  stuckUserText,
  stuckAdminLine,
  findLostWindowTasks,
  lostWindowUserText,
  lostWindowAdminLine,
  LOST_WINDOW_AFTER_MS,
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

describe('lost paid-cancel windows (#4190): charged, never dispatched', () => {
  const lost = (over: Partial<WatchdogTask> = {}): WatchdogTask => ({
    jobId: 'job-lost',
    chatId: 42,
    modelId: 'ai-reels-hedra',
    createdAt: NOW - 60_000,
    paidCancelUntil: NOW - LOST_WINDOW_AFTER_MS - 1,
    costStars: 25,
    ...over,
  })

  it('an expired stamp with a known cost is a definitive lost window', () => {
    expect(findLostWindowTasks([lost()], NOW)).toHaveLength(1)
  })

  it('a stamp inside its grace is not trusted yet', () => {
    expect(
      findLostWindowTasks(
        [lost({ paidCancelUntil: NOW - LOST_WINDOW_AFTER_MS + 1 })],
        NOW
      )
    ).toHaveLength(0)
  })

  it("a task without the stamp is the stuck scan's business, never a refund", () => {
    expect(findLostWindowTasks([task()], NOW)).toHaveLength(0)
    expect(
      findLostWindowTasks([lost({ paidCancelUntil: undefined })], NOW)
    ).toHaveLength(0)
  })

  it('a stamp without a cost cannot size a refund, so it is skipped', () => {
    expect(
      findLostWindowTasks([lost({ costStars: undefined })], NOW)
    ).toHaveLength(0)
    expect(findLostWindowTasks([lost({ costStars: 0 })], NOW)).toHaveLength(0)
  })

  it('the user copy names the refund amount in both languages', () => {
    expect(lostWindowUserText(true, 25).includes('25⭐')).toBe(true)
    expect(lostWindowUserText(false, 25).includes('Refunding 25⭐')).toBe(true)
  })

  it('the admin line names the job and the refund', () => {
    const line = lostWindowAdminLine(lost())
    expect(line.includes('job-lost')).toBe(true)
    expect(line.includes('25⭐')).toBe(true)
    expect(line.includes('refunded')).toBe(true)
  })
})
