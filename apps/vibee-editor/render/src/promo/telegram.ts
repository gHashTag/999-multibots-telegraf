/**
 * THE ONLY FILE OF THE FACTORY THAT SENDS TO TELEGRAM, from the person's own
 * account (tg_sessions). It writes to channels and groups they run and to
 * their own stories; there is no way in here to write to a person.
 */
import { withTelegram } from '../onboarding/tg-session'
import type { Db } from '../onboarding/road'

export interface Place {
  id: string
  title: string
  username: string
  kind: 'channel' | 'group'
  people: number
}
export interface Letter {
  text: string
  link: string
  button: string
  media: Buffer[]
}
export interface Telegram {
  places(who: string): Promise<Place[]>
  post(who: string, place: string, x: Letter): Promise<number>
  story(who: string, x: Letter): Promise<number>
  join(who: string, bot: string): Promise<string>
}

const html = (x: string) =>
  x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** An error as Telegram names it: PREMIUM_ACCOUNT_REQUIRED and the like. */
export const nameOfError = (e: unknown): string =>
  String(
    (e as { errorMessage?: string })?.errorMessage ?? (e as Error)?.message ?? e
  ).slice(0, 160)

// t27-plumbing: it only reads Telegram's own flags; the rule is ONLY_OWN_PLACES of the spec
const mayPost = (e: any): Place['kind'] | null => {
  if (e?.className !== 'Channel' && e?.className !== 'Chat') return null
  if (e.left || e.deactivated || e.migratedTo) return null
  if (e.broadcast)
    return e.creator || e.adminRights?.postMessages ? 'channel' : null
  return e.creator || e.adminRights ? 'group' : null
}

export const telegramOf = (db: Db): Telegram => {
  const file = async (name: string, b: Buffer) => {
    const { CustomFile } = await import('telegram/client/uploads')
    return new CustomFile(name, b.length, '', b)
  }
  return {
    places: who =>
      withTelegram(db, who, async c => {
        const out: Place[] = []
        for (const d of await c.getDialogs({ limit: 300 })) {
          const kind = mayPost(d.entity)
          if (kind)
            out.push({
              id: String(d.id),
              title: String(d.title ?? ''),
              username: String(d.entity.username ?? ''),
              kind,
              people: Number(d.entity.participantsCount ?? 0),
            })
        }
        return out.sort((a, b) => b.people - a.people)
      }),

    post: (who, place, x) =>
      withTelegram(db, who, async c => {
        // A session kept as a string knows nobody until the dialogs are read.
        const d = (await c.getDialogs({ limit: 300 })).find(
          (y: any) => String(y.id) === place
        )
        // Rights are asked about again: they may have been taken since.
        if (!d || !mayPost(d.entity)) throw new Error('NOT_MY_PLACE')
        const caption = `${html(x.text)}\n\n<a href="${html(x.link)}">${html(x.button)}</a>`
        const files = await Promise.all(
          x.media.map((b, i) => file(`t27-${i + 1}.jpg`, b))
        )
        const sent = await c.sendFile(d.inputEntity, {
          file: files.length > 1 ? files : files[0],
          caption: files.length > 1 ? [caption] : caption,
          parseMode: 'html',
          forceDocument: false,
        })
        return Number((Array.isArray(sent) ? sent[0] : sent)?.id ?? 0)
      }),

    story: (who, x) =>
      withTelegram(db, who, async (c, Api) => {
        const up = await c.uploadFile({
          file: await file('t27.mp4', x.media[0]),
          workers: 1,
        })
        const { generateRandomBigInt } = await import('telegram/Helpers')
        const send = (areas: boolean) =>
          c.invoke(
            new Api.stories.SendStory({
              peer: new Api.InputPeerSelf(),
              media: new Api.InputMediaUploadedDocument({
                file: up,
                mimeType: 'video/mp4',
                attributes: [
                  new Api.DocumentAttributeVideo({
                    duration: 15,
                    w: 720,
                    h: 1280,
                    supportsStreaming: true,
                  }),
                ],
              }),
              caption: `${x.text}\n${x.link}`,
              ...(areas
                ? {
                    mediaAreas: [
                      new Api.MediaAreaUrl({
                        coordinates: new Api.MediaAreaCoordinates({
                          x: 50,
                          y: 86,
                          w: 72,
                          h: 9,
                          rotation: 0,
                        }),
                        url: x.link,
                      }),
                    ],
                  }
                : {}),
              privacyRules: [new Api.InputPrivacyValueAllowAll()],
              randomId: generateRandomBigInt(),
              period: 86400,
            })
          )
        let r: any
        try {
          r = await send(true)
        } catch (e) {
          // The link area is a right of Premium; the story goes without it. Any
          // other refusal is an answer, and nothing is tried again.
          if (!/AREA|ENTIT/i.test(nameOfError(e))) throw e
          r = await send(false)
        }
        return Number(
          (r?.updates ?? []).find((u: any) => u.className === 'UpdateStoryID')
            ?.id ?? 0
        )
      }),

    /** The person's own link of a bot's affiliate program; Telegram pays the share. */
    join: (who, bot) =>
      withTelegram(db, who, async (c, Api) => {
        const r = await c.invoke(
          new Api.payments.ConnectStarRefBot({
            peer: new Api.InputPeerSelf(),
            bot: await c.getInputEntity(bot),
          })
        )
        const url = String(r?.connectedBots?.[0]?.url ?? '')
        if (!/^https:\/\/t\.me\//.test(url)) throw new Error('NO_PROGRAM')
        return url
      }),
  }
}
