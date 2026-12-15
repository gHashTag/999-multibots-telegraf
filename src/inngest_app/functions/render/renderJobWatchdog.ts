import { inngest, createInngestFailureHandler } from '../../client'
import { logger } from '@/utils/logger'
import { videoTaskStore } from '@/services/video-task-store'
import { resolveAdminChatId } from '@/helpers/adminChatId'
import { telegramApiFor } from '@/services/telegramApi'
import {
  findStuckTasks,
  stuckUserText,
  stuckAdminLine,
  WatchdogTask,
} from './watchdogCore'

/**
 * 🩺 Render Job Watchdog (#4178)
 *
 * A lost webhook or an unset BASE_WEBHOOK_URL silently loses a paid video:
 * the wizard promised "you will be notified", and nothing ever fires. This
 * cron scans the in-process videoTaskStore every 10 minutes and, for a task
 * still undelivered after STUCK_AFTER_MS, edits nothing but SENDS:
 * - to the user: an honest "generation seems stuck, support will refund" note;
 * - to admins: a compact list of the stuck jobIds with model/chat/age.
 *
 * MONEY CONTRACT: the watchdog never refunds. Delivery deletes the store
 * entry, so "still present" only means "not delivered YET" -- a late webhook
 * after a watchdog refund would hand the user both the video and the stars.
 * Refunds stay bound to definitive failure events (#4176, #4184).
 *
 * Once-per-job: the notified set is per-process (the store keeps entries for
 * one hour, the cron fires every 10 minutes), so a single stuck task can
 * produce at most one user note per process even if the bot restarts between
 * checks -- acceptable for a notice, and re-notifying after a restart is a
 * feature, not a leak.
 */

const notifiedJobIds = new Set<string>()

async function sendTelegram(
  chatId: string | number,
  text: string
): Promise<boolean> {
  const botToken = process.env.BOT_TOKEN_1
  if (!botToken) {
    logger.warn('[RENDER-WATCHDOG] No BOT_TOKEN_1, cannot send notice', {
      chatId,
    })
    return false
  }
  try {
    const resp = await fetch(`${telegramApiFor(botToken)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    })
    if (!resp.ok) {
      logger.warn('[RENDER-WATCHDOG] Telegram send refused', {
        chatId,
        status: resp.status,
      })
      return false
    }
    return true
  } catch (error) {
    logger.error('[RENDER-WATCHDOG] Telegram send failed', {
      chatId,
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}

export const renderJobWatchdog = inngest.createFunction(
  {
    id: 'render-job-watchdog',
    name: '🩺 Render Job Watchdog',
    retries: 2,
    onFailure: createInngestFailureHandler('render-job-watchdog'),
  },
  { cron: '*/10 * * * *' },
  async ({ step }) => {
    const stuck = await step.run('find-stuck-render-jobs', async () => {
      const tasks: WatchdogTask[] = []
      for (const [jobId, ctx] of videoTaskStore.getAllTasks()) {
        tasks.push({
          jobId,
          chatId: ctx.chatId,
          modelId: ctx.modelId,
          botName: ctx.botName,
          createdAt: ctx.createdAt,
        })
      }
      const found = findStuckTasks(tasks, Date.now(), notifiedJobIds)
      logger.info('[RENDER-WATCHDOG] Scan complete', {
        total: tasks.length,
        stuck: found.length,
      })
      return found
    })

    if (stuck.length === 0) {
      return { success: true, checked: 0, notified: 0 }
    }

    const result = await step.run('notify-stuck-render-jobs', async () => {
      let delivered = 0
      for (const task of stuck) {
        let sent = false
        if (task.chatId) {
          // Language: the store does not carry it, so send both languages'
          // essence via the RU-first text used by the wizards' own audience.
          // A follow-up can plumb is_ru into VideoTaskContext.
          sent = await sendTelegram(task.chatId, stuckUserText(true))
        }
        delivered += sent ? 1 : 0
        notifiedJobIds.add(task.jobId)
      }

      const adminChatId = resolveAdminChatId()
      if (adminChatId) {
        const lines = stuck.map(stuckAdminLine).join('\n• ')
        await sendTelegram(
          adminChatId,
          `🩺 <b>Stuck render jobs (#4178 watchdog)</b>\n\n• ${lines}\n\nThey were NOT refunded (late webhook would mint). Check the provider dashboard.`
        )
      }
      return { checked: stuck.length, notified: delivered }
    })

    return { success: true, ...result }
  }
)
