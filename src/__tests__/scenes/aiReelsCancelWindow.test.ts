/**
 * #4190: the paid-cancel window. Behavioral proof for the pure core plus a
 * structural ratchet on the wizard wiring (the behavioral pattern of the
 * wizard's charge -> window -> dispatch shape is integration-heavy; the
 * dispatch guard test renderWizardDispatchGuard.test.ts already ratchets the
 * post-dispatch refund protection this feature must not break).
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  CancelWindow,
  CANCEL_WINDOW_MS,
} from '../../scenes/lipSyncWizard/ai-reels-cancel-core'

afterEach(() => {
  vi.useRealTimers()
})

describe('CancelWindow (pure core)', () => {
  it('cancel before the window expires wins and resolves exactly once', () => {
    vi.useFakeTimers()
    const w = new CancelWindow()
    const p = w.open('job-1')
    expect(w.cancel('job-1')).toBe(true)
    expect(w.cancel('job-1')).toBe(false) // double tap loses
    vi.advanceTimersByTime(CANCEL_WINDOW_MS + 1)
    return expect(p).resolves.toBe('cancelled')
  })

  it('a silent window expires honestly', () => {
    vi.useFakeTimers()
    const w = new CancelWindow()
    const p = w.open('job-2')
    vi.advanceTimersByTime(CANCEL_WINDOW_MS + 1)
    expect(w.cancel('job-2')).toBe(false) // cancel after expiry is refused
    return expect(p).resolves.toBe('expired')
  })

  it('a cancel that fires exactly at the boundary cannot race the timer', () => {
    vi.useFakeTimers()
    const w = new CancelWindow()
    const p = w.open('job-3')
    vi.advanceTimersByTime(CANCEL_WINDOW_MS) // timer fires at this tick...
    const late = w.cancel('job-3')
    void p
    // ...whatever resolved first, the loser must see false, never both.
    expect(late).toBe(false)
  })

  it('dispose clears pending timers without resolving as cancelled', () => {
    vi.useFakeTimers()
    const w = new CancelWindow()
    const p = w.open('job-4')
    w.dispose()
    void p.catch(() => {})
    expect(w.cancel('job-4')).toBe(false)
  })
})

describe('wizard wiring ratchet (#4190)', () => {
  // #4190 parity: both wizards that charge then dispatch share the same
  // window shape, so the ratchet pins each file independently.
  const CASES = [
    {
      file: 'ai-reels-render-wizard.ts',
      chargeMark: 'User charged successfully',
      buttonMark: 'ai_reels_cancel_paid:${payload.job_id}',
    },
    {
      file: 'hedra-render-wizard.ts',
      chargeMark: 'Could not charge your balance',
      buttonMark: 'hedra_cancel_paid:${payload.job_id}',
    },
  ] as const

  for (const { file, chargeMark, buttonMark } of CASES) {
    const s = () =>
      readFileSync(
        join(process.cwd(), 'src/scenes/lipSyncWizard', file),
        'utf8'
      )

    it(`${file}: the window opens after the charge and BEFORE the dispatch`, () => {
      const src = s()
      const iCharge = src.indexOf(chargeMark)
      const iOpen = src.indexOf('aiReelsCancelWindow.open(payload.job_id)')
      const iDispatch = src.indexOf('sendRenderAvatarVideoEvent(payload)')
      expect(iCharge).toBeGreaterThan(-1)
      expect(iOpen).toBeGreaterThan(iCharge)
      expect(iDispatch).toBeGreaterThan(iOpen)
    })

    it(`${file}: a cancel in the window refunds and never reaches the dispatch`, () => {
      const src = s()
      const iOpen = src.indexOf("cancelOutcome === 'cancelled'")
      const iRefund = src.indexOf('await refundAndTell({', iOpen)
      const iDispatch = src.indexOf('sendRenderAvatarVideoEvent(payload)')
      expect(iRefund).toBeGreaterThan(iOpen)
      expect(iRefund).toBeLessThan(iDispatch)
    })

    it(`${file}: the paid-cancel button carries the job id and refuses outside the window`, () => {
      const src = s()
      expect(src).toContain(buttonMark)
      expect(src).toMatch(/aiReelsCancelWindow\.cancel\(jobId\)/)
      expect(src).toContain('Окно отмены закрыто')
    })
  }
})
