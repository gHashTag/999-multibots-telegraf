/**
 * Pure core of the render-job watchdog (#4178), kept free of Inngest and
 * Telegram so the thresholds and the once-per-job contract are unit-testable.
 *
 * Contract (money-safe by construction):
 * - A task still present in videoTaskStore past its age budget is STUCK for
 *   notification purposes: delivery deletes the entry, so presence means no
 *   delivery has happened yet.
 * - The watchdog NOTIFIES (user + admin) but NEVER refunds. A late webhook
 *   after a watchdog refund would mint (video AND stars); refunds stay bound
 *   to definitive failure events (#4176, #4184) where the job is known dead.
 * - Each jobId is notified at most once per process lifetime: the cron runs
 *   every 10 minutes and the store keeps entries for an hour, so without the
 *   once-guard the same stuck task would nag six times.
 */

/** A task is considered stuck after this long without delivery. */
// t27-plumbing: notification budget for an admin/user heads-up, not a money or eligibility rule
export const STUCK_AFTER_MS = 30 * 60 * 1000

export interface WatchdogTask {
  jobId: string
  telegramId?: number
  chatId?: number
  modelId?: string
  botName?: string
  createdAt?: number
  isRu?: boolean
  // #4190 crash safety: present and expired => the wizard charged the person,
  // opened the paid-cancel window, and DIED before the dispatch overwrite or
  // the cancel delete. That is the only shape a refund may trust here.
  paidCancelUntil?: number
  costStars?: number
}

/** Entries the cron should act on now: stuck AND not yet notified. */
export function findStuckTasks(
  tasks: Iterable<WatchdogTask>,
  now: number,
  alreadyNotified: ReadonlySet<string> = new Set(),
  stuckAfterMs: number = STUCK_AFTER_MS
): WatchdogTask[] {
  const out: WatchdogTask[] = []
  for (const task of tasks) {
    if (!task.jobId || alreadyNotified.has(task.jobId)) continue
    if (typeof task.createdAt !== 'number') continue
    if (now - task.createdAt < stuckAfterMs) continue
    out.push(task)
  }
  return out
}

/** RU/EN copy for the user's stuck notice. Honest about the webhook delay. */
export function stuckUserText(isRu: boolean): string {
  return isRu
    ? '⚠️ Похоже, генерация зависла дольше обычного. Мы проверяем заказ со своей стороны.\n\n' +
        'Если видео не придёт в течение часа, напишите в поддержку — звёзды вернём.'
    : '⚠️ Your generation seems stuck longer than usual. We are checking the job on our side.\n\n' +
        'If the video does not arrive within an hour, contact support — we will refund your stars.'
}

// t27-plumbing: UI-language pick for a notification, not a money or eligibility rule
export function noticeIsRu(task: { isRu?: boolean }): boolean {
  // Tasks saved before the field existed have no language recorded; the
  // wizards' own audience is RU-first, so keep the previous behavior.
  return task.isRu ?? true
}

/** Compact admin alert line for one stuck job. */
export function stuckAdminLine(task: WatchdogTask, now = Date.now()): string {
  const ageMin =
    typeof task.createdAt === 'number'
      ? Math.round((now - task.createdAt) / 60000)
      : -1
  return `${task.jobId} (${task.modelId || 'unknown model'}, chat ${task.chatId || '?'}, ~${ageMin}m, bot ${task.botName || '?'})`
}

/**
 * Grace past the window deadline before the watchdog trusts the stamp: a live
 * wizard clears it (overwrite) the moment it proceeds to dispatch, so an
 * expired stamp means the process died. The grace just keeps the refund off
 * the exact boundary tick. MONEY-RULE threshold: refund fires only on this.
 */
// t27-plumbing: money-recovery latency bound, defined with the refund it gates
export const LOST_WINDOW_AFTER_MS = 60 * 1000

/**
 * Lost paid-cancel windows (#4190): charged, window opened, process died
 * before the dispatch. Definitive "never dispatched", unlike a merely stuck
 * task, so a refund here cannot mint -- no provider job exists to deliver.
 */
export function findLostWindowTasks(
  tasks: Iterable<WatchdogTask>,
  now: number,
  lostAfterMs: number = LOST_WINDOW_AFTER_MS
): WatchdogTask[] {
  const out: WatchdogTask[] = []
  for (const task of tasks) {
    if (typeof task.paidCancelUntil !== 'number') continue
    if (typeof task.costStars !== 'number' || task.costStars <= 0) continue
    if (now - task.paidCancelUntil < lostAfterMs) continue
    out.push(task)
  }
  return out
}

/** RU/EN copy for the lost-window refund notice. */
export function lostWindowUserText(isRu: boolean, stars: number): string {
  return isRu
    ? `↩️ Оплата за заказ принята, но запуск не произошёл (сервис перезапустился в момент подготовки). Возвращаем ${stars}⭐ — закажите заново, когда будете готовы.`
    : `↩️ Your payment was accepted but the render never started (the service restarted mid-preparation). Refunding ${stars}⭐ — please order again whenever you are ready.`
}

/** Compact admin alert line for one lost-window job. */
// Narrow field shape: Inngest step.run JSON-serializes step returns, so the
// caller passes a serialized task (fields optional), not the full interface.
export function lostWindowAdminLine(task: {
  jobId?: string
  modelId?: string
  chatId?: number
  costStars?: number
  paidCancelUntil?: number
}): string {
  return `${task.jobId} (${task.modelId || 'unknown model'}, chat ${task.chatId || '?'}, ${task.costStars}⭐, window ended ${Math.round((Date.now() - (task.paidCancelUntil || 0)) / 60000)}m ago) -- refunded`
}
