/**
 * PROGRESS HEARTBEAT FOR LONG RENDER JOBS (#4177).
 *
 * Measured 2026-12-15: after the wizard's "request sent" message the chat is
 * dead for the whole 2-5+ minute job. setInterval across src/scenes: 0; the
 * riddle pipeline sent zero messages to the user. The pipeline DOES know where
 * it is -- it is the thing doing the work -- so it edits ONE telegram message
 * the wizard left behind, at milestones.
 *
 * Contract (refuse-to-guess, same voice as the onFailure refund):
 * - The wizard attaches progress_chat_id / progress_message_id /
 *   progress_started_at when it can; without them this edits NOTHING.
 * - A heartbeat failure is swallowed: progress must never break a paid job.
 * - A handler retry replays the milestone edits; editing the same text twice
 *   is harmless, and Telegram tolerates identical text with silent_ignore.
 */

export interface ProgressEventData {
  progress_chat_id?: number | string
  progress_message_id?: number
  progress_started_at?: number
  bot_name?: string
}

export function extractProgressTarget(
  eventData: unknown
): {
  chatId: number | string
  messageId: number
  startedAt: number
  botName?: string
} | null {
  const d = eventData as ProgressEventData | null
  if (!d) return null
  if (typeof d.progress_message_id !== 'number') return null
  if (
    typeof d.progress_chat_id !== 'number' &&
    typeof d.progress_chat_id !== 'string'
  )
    return null
  return {
    chatId: d.progress_chat_id as number | string,
    messageId: d.progress_message_id,
    startedAt:
      typeof d.progress_started_at === 'number'
        ? d.progress_started_at
        : Date.now(),
    botName: d.bot_name,
  }
}

/**
 * Edit the wizard's placeholder message with a milestone + elapsed minutes.
 * Returns true when an edit was attempted, false when there was no target --
 * tests and logs read that instead of guessing.
 */
export async function editProgressFromEvent(
  eventData: unknown,
  stage: string
): Promise<boolean> {
  const target = extractProgressTarget(eventData)
  if (!target) return false
  try {
    const minutes = Math.max(
      0,
      Math.round((Date.now() - target.startedAt) / 60000)
    )
    const { getBotByName } = await import('@/core/bot')
    const { bot } = await getBotByName(target.botName || '')
    if (!bot) return false
    await bot.telegram.editMessageText(
      target.chatId,
      target.messageId,
      undefined,
      `⏳ Ещё рендерим — ${stage}. Прошло ~${minutes} мин.\n/ Still rendering — ${stage}, ~${minutes} min in.`
    )
    return true
  } catch {
    // A heartbeat is never worth a paid job.
    return true
  }
}
