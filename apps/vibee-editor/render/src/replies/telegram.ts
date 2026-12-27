/**
 * WHO WAITS FOR AN ANSWER, AND THE ONE LETTER THAT GOES BACK, from the
 * person's own Telegram. The letter has no road of its own: replies.ts calls
 * it for a draft the owner has pressed, and only while the talk still ends
 * where the draft was made.
 */
import {
  DIALOGS,
  FRESH_DAYS,
  LINES,
  LINE_MAX,
  QUIET_S,
  type Line,
} from '../../../packages/vibee-atoms/src/reply-desk'
import type { Db } from '../onboarding/road'
import { withTelegram } from '../onboarding/tg-session'

export interface Waiting {
  peer: string
  name: string
  username: string
  /** The id of their last message: a draft belongs to it. */
  last: number
  lines: Line[]
}
export interface ReplyTelegram {
  waiting(
    who: string,
    known: (w: { peer: string; last: number }) => boolean,
    max: number
  ): Promise<Waiting[]>
  /** The id of what was sent; null when the talk has moved on. */
  send(
    who: string,
    peer: string,
    last: number,
    x: { text: string; picture: Buffer | null }
  ): Promise<number | null>
}

const DAY_S = 86_400 // t27-plumbing: seconds in a day, a unit
const SERVICE = '777000' // t27-plumbing: Telegram's own account
const textOf = (m: any): string =>
  String(m?.message || (m?.media ? '[file]' : '')).slice(0, LINE_MAX)

export const replyTelegram = (db: Db): ReplyTelegram => ({
  waiting: (who, known, max) =>
    withTelegram(db, who, async c => {
      const now = Date.now() / 1000
      const out: Waiting[] = []
      for (const d of await c.getDialogs({ limit: DIALOGS })) {
        const e = d.entity
        const m = d.message
        if (out.length >= max) break
        if (!d.isUser || !e || e.bot || e.self || e.deleted || e.support)
          continue
        const peer = String(e.id)
        if (peer === SERVICE || peer === who || !m || m.out) continue
        const age = now - Number(m.date)
        if (age < QUIET_S || age > FRESH_DAYS * DAY_S) continue
        if (known({ peer, last: Number(m.id) })) continue
        const read = await c.getMessages(d.inputEntity, { limit: LINES })
        const lines = [...read]
          .reverse()
          .map((x: any) => ({ out: Boolean(x.out), text: textOf(x) }))
          .filter((x: Line) => x.text)
        if (!lines.length) continue
        out.push({
          peer,
          name: [e.firstName, e.lastName]
            .filter(Boolean)
            .join(' ')
            .slice(0, 80),
          username: String(e.username ?? ''),
          last: Number(m.id),
          lines,
        })
      }
      return out
    }),

  send: (who, peer, last, x) =>
    withTelegram(db, who, async c => {
      // A session kept as a string knows nobody until the dialogs are read.
      const d = (await c.getDialogs({ limit: DIALOGS * 3 })).find(
        (y: any) => y.isUser && String(y.entity?.id) === peer
      )
      if (!d || Number(d.message?.id) !== last) return null
      if (!x.picture)
        return Number(
          (
            await c.sendMessage(d.inputEntity, {
              message: x.text,
              parseMode: null,
            })
          )?.id ?? 0
        )
      const { CustomFile } = await import('telegram/client/uploads')
      const sent = await c.sendFile(d.inputEntity, {
        file: new CustomFile('t27.jpg', x.picture.length, '', x.picture),
        caption: x.text,
        parseMode: null,
        forceDocument: false,
      })
      return Number(sent?.id ?? 0)
    }),
})
