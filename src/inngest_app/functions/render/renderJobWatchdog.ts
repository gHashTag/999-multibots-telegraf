import { inngest, createInngestFailureHandler } from '../../client'
import { logger } from '@/utils/logger'
import { videoTaskStore } from '@/services/video-task-store'
import { resolveAdminChatId } from '@/helpers/adminChatId'
import { telegramApiFor } from '@/services/telegramApi'
import { updateUserBalance } from '@/core/supabase/updateUserBalance'
import { PaymentType } from '@/interfaces/payments.interface'
import {
  findStuckTasks,
  stuckUserText,
  noticeIsRu,
  stuckAdminLine,
  findLostWindowTasks,
  lostWindowUserText,
  lostWindowAdminLine,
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
    // #4190 lost paid-cancel windows: the wizard charged, opened its 20 s
    // window, and the process died before the dispatch. The store stamp makes
    // "never dispatched" definitive, so refunding here cannot mint (contrast
    // the stuck scan below, which must never refund). Idempotence: each refund
    // deletes its store entry inside the same pass, so an Inngest retry of a
    // half-finished pass re-reads the store and only sees what is left.
    const lost = await step.run('find-lost-cancel-windows', async () => {
      const all: WatchdogTask[] = []
      for (const [jobId, ctx] of videoTaskStore.getAllTasks()) {
        all.push({
          jobId,
          telegramId: ctx.telegramId,
          chatId: ctx.chatId,
          modelId: ctx.modelId,
          botName: ctx.botName,
          createdAt: ctx.createdAt,
          isRu: ctx.isRu,
          paidCancelUntil: ctx.paidCancelUntil,
          costStars: ctx.costStars,
        })
      }
      const found = findLostWindowTasks(all, Date.now())
      logger.info('[RENDER-WATCHDOG] lost-window scan complete', {
        total: all.length,
        lost: found.length,
      })
      return found
    })

    const lostResult = await step.run(
      'refund-lost-cancel-windows',
      async () => {
        let refunded = 0
        let failed = 0
        const adminLines: string[] = []
        for (const task of lost) {
          if (!task.telegramId) {
            failed++
            continue
          }
          const ok = await updateUserBalance(
            String(task.telegramId),
            task.costStars || 0,
            PaymentType.MONEY_INCOME,
            'Refund: render cancelled before dispatch (service restart)',
            {
              bot_name: task.botName || 'unknown_bot',
              service_type: 'refund',
            }
          )
          if (!ok) {
            failed++
            logger.error('[RENDER-WATCHDOG] lost-window refund failed', {
              jobId: task.jobId,
              chatId: task.chatId,
              amount: task.costStars,
            })
            continue
          }
          refunded++
          adminLines.push(lostWindowAdminLine(task))
          await sendTelegram(
            task.chatId || task.telegramId,
            lostWindowUserText(noticeIsRu(task), task.costStars || 0)
          )
          // The entry IS the refund-once guarantee: deleting it before any
          // retry keeps a second pass from paying the same job again.
          videoTaskStore.deleteTask(task.jobId)
        }
        if (adminLines.length > 0) {
          const adminChatId = resolveAdminChatId()
          if (adminChatId) {
            await sendTelegram(
              adminChatId,
              `↩️ <b>Lost cancel windows refunded (#4190)</b>\n\n• ${adminLines.join('\n• ')}\n\nCharged before dispatch, process died inside the window; store stamp proved no job existed.`
            )
          }
        }
        return { lost: lost.length, refunded, failed }
      }
    )

    const stuck = await step.run('find-stuck-render-jobs', async () => {
      const tasks: WatchdogTask[] = []
      for (const [jobId, ctx] of videoTaskStore.getAllTasks()) {
        tasks.push({
          jobId,
          chatId: ctx.chatId,
          modelId: ctx.modelId,
          botName: ctx.botName,
          createdAt: ctx.createdAt,
          isRu: ctx.isRu,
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
          sent = await sendTelegram(
            task.chatId,
            stuckUserText(noticeIsRu(task))
          )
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
