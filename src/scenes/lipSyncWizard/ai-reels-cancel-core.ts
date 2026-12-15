/**
 * Pure core of the paid-cancel window (#4190): after the charge but BEFORE the
 * render job is dispatched, the person may cancel and get every star back.
 *
 * Contract:
 * - The window opens right after a successful charge and the wizard AWAITS it
 *   before `sendRenderAvatarVideoEvent`; a cancel resolves first and the
 *   dispatch never happens, so nothing can mint (video AND refund).
 * - After the window expires the job dispatches and the cancel button must
 *   refuse honestly: post-dispatch refunds are forbidden (#1331 -- a late
 *   webhook would mint video AND stars).
 * - `cancel` pays out at most once per job id: a double tap and the expired
 *   timer both lose against the first resolution.
 */

/** How long the person may back out after paying, before the render starts. */
// t27-plumbing: a user-facing cancel window budget for the pre-dispatch pause, not a money or eligibility rule
export const CANCEL_WINDOW_MS = 20_000

export type CancelOutcome = 'cancelled' | 'expired'

export class CancelWindow {
  private waiters = new Map<
    string,
    {
      resolve: (outcome: CancelOutcome) => void
      timer: ReturnType<typeof setTimeout>
    }
  >()

  /** Open the window for one job: resolves with the outcome when it closes. */
  open(
    jobId: string,
    windowMs: number = CANCEL_WINDOW_MS
  ): Promise<CancelOutcome> {
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        this.waiters.delete(jobId)
        resolve('expired')
      }, windowMs)
      this.waiters.set(jobId, { resolve, timer })
    })
  }

  /** The cancel button: true only while the window is still open for the job. */
  // t27-plumbing: reads user intent for a notification-and-refund action, not a money or eligibility rule
  cancel(jobId: string): boolean {
    const waiter = this.waiters.get(jobId)
    if (!waiter) return false
    clearTimeout(waiter.timer)
    this.waiters.delete(jobId)
    waiter.resolve('cancelled')
    return true
  }

  /** Close without a cancel decision (process shutdown, tests). */
  dispose(): void {
    for (const [, waiter] of this.waiters) clearTimeout(waiter.timer)
    this.waiters.clear()
  }
}

export const aiReelsCancelWindow = new CancelWindow()
