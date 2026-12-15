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
  chatId?: number
  modelId?: string
  botName?: string
  createdAt?: number
  isRu?: boolean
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
