/**
 * The person's own Telegram session, opened for one call and hung up after it.
 *
 * The same rules as `client()` in agent/telegram-tools.ts: the row in
 * tg_sessions by the caller's proven id, and the owner's environment string
 * only for the owner. It is written again here, small, because that file
 * carries the whole agent with it and this service is one bundle of its own.
 */
import { hangUp } from '../agent/hang-up'
import { isDeadSession } from '../agent/tg-errors'
import { PLATFORM_OWNER_FALLBACK } from '../platform-owner'
import type { BotMessage, WalkClient } from './bot-walk'
import type { Db } from './road'

async function sessionOf(db: Db, who: string): Promise<string> {
  try {
    const { rows } = await db.query(
      'SELECT session FROM tg_sessions WHERE telegram_id = $1',
      [who]
    )
    if (rows[0]?.session) return String(rows[0].session)
  } catch {
    // No table on a fresh base: only the owner's string is left.
  }
  const owner = process.env.OWNER_TELEGRAM_ID || PLATFORM_OWNER_FALLBACK
  return who === owner ? process.env.TELEGRAM_SESSION_STRING || '' : ''
}

export async function withTelegram<T>(
  db: Db,
  who: string,
  fn: (c: any, Api: any) => Promise<T>
): Promise<T> {
  const session = await sessionOf(db, who)
  if (!session)
    throw new Error(
      'Your Telegram is not connected. Open https://app.t27.ai/profile and connect it, then call again.'
    )
  const apiId = Number(
    process.env.TELEGRAM_API_ID || process.env.TG_API_ID || 0
  )
  const apiHash = process.env.TELEGRAM_API_HASH || ''
  if (!apiId || !apiHash)
    throw new Error('TELEGRAM_API_ID / TELEGRAM_API_HASH are not set')
  const { TelegramClient, Api } = await import('telegram')
  const { StringSession } = await import('telegram/sessions')
  const c = new TelegramClient(new StringSession(session), apiId, apiHash, {
    connectionRetries: 3,
    floodSleepThreshold: 5,
  })
  c.setLogLevel('none' as never)
  try {
    await c.connect()
    return await fn(c, Api)
  } catch (e) {
    if (isDeadSession(e))
      throw new Error(
        'The Telegram session has expired. Connect the account again in the app.'
      )
    throw e
  } finally {
    await hangUp(c as never)
  }
}

const labels = (m: any): any[] =>
  (m.replyMarkup?.rows ?? []).flatMap((r: any) => r.buttons ?? [])

export function walkClient(c: any, Api: any): WalkClient {
  const find = async (bot: string, id: number, text: string) => {
    const [m] = await c.getMessages(bot, { ids: [id] })
    return labels(m ?? {}).find((b: any) => b.text === text)
  }
  return {
    isBot: async bot => {
      const e = await c.getEntity(bot)
      return e?.className === 'User' && e.bot === true
    },
    send: async (bot, text) => (await c.sendMessage(bot, { message: text })).id,
    read: async bot => {
      const all = await c.getMessages(bot, { limit: 12 })
      return all
        .filter((m: any) => !m.out && m.className === 'Message')
        .reverse()
        .map((m: any): BotMessage & { edited: number } => ({
          id: m.id,
          text: String(m.message ?? '').slice(0, 1500),
          buttons: labels(m).map((b: any) => String(b.text)),
          ...(m.media && m.media.className !== 'MessageMediaWebPage'
            ? { media: String(m.media.className).replace('MessageMedia', '') }
            : {}),
          edited: Number(m.editDate ?? 0),
        }))
    },
    press: async (bot, id, text) => {
      const b = await find(bot, id, text)
      switch (b?.className) {
        case 'KeyboardButton':
          await c.sendMessage(bot, { message: text })
          return null
        case 'KeyboardButtonCallback':
          try {
            await c.invoke(
              new Api.messages.GetBotCallbackAnswer({
                peer: bot,
                msgId: id,
                data: b.data,
              })
            )
          } catch (e: any) {
            // The bot often answers with a message and never closes the press.
            if (!/BOT_RESPONSE_TIMEOUT/.test(String(e?.errorMessage ?? e)))
              throw e
          }
          return null
        case 'KeyboardButtonWebView':
        case 'KeyboardButtonSimpleWebView':
          return `opens the app: ${String(b.url).split(/[?#]/)[0]}`
        case 'KeyboardButtonUrl':
          return `a link: ${String(b.url)}`
        case 'KeyboardButtonBuy':
          return 'a payment button: a person pays, not a test'
        default:
          return `not pressed: ${b?.className ?? 'the button is gone'}`
      }
    },
    sleep: ms => new Promise(r => setTimeout(r, ms)),
  }
}
