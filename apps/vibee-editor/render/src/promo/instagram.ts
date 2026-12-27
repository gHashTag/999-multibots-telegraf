/**
 * INSTAGRAM, THROUGH THE CONNECTION THAT IS ALREADY THERE (meta-connect.t27):
 * a post is a carousel of the three slides, a story is the film. Instagram
 * takes the files from their public address.
 */
import {
  graphVersion,
  readTokens,
  scrub,
  statusView,
} from '../agent/meta-connect'
import type { Db } from '../onboarding/road'

export interface Instagram {
  account(owner: string): Promise<string | null>
  publish(
    owner: string,
    kind: 'post' | 'story',
    urls: string[],
    caption: string
  ): Promise<string>
}

const held = async (db: Db, owner: string) => {
  const all = await readTokens(db as never, owner).catch(() => [])
  const t = all.find(x => x.network === 'facebook')
  const view = t && statusView([t], Date.now())[0]
  return t && view?.usable && t.meta.ig_id ? t : null
}

export const instagramOf = (
  db: Db,
  send: typeof fetch = fetch,
  wait: (ms: number) => Promise<unknown> = ms =>
    new Promise(r => setTimeout(r, ms))
): Instagram => ({
  account: async owner =>
    String((await held(db, owner))?.meta.ig_username ?? '') || null,
  publish: async (owner, kind, urls, caption) => {
    const t = await held(db, owner)
    if (!t) throw new Error('INSTAGRAM_NOT_CONNECTED')
    const base = `https://graph.facebook.com/${graphVersion()}`
    const call = async (
      path: string,
      args: Record<string, string>,
      method = 'POST'
    ): Promise<Record<string, string>> => {
      const q = new URLSearchParams({ ...args, access_token: t.token })
      const r = await send(
        method === 'GET' ? `${base}/${path}?${q}` : `${base}/${path}`,
        method === 'GET' ? {} : { method, body: q }
      )
      const a = (await r.json()) as any
      if (!r.ok || a.error)
        throw new Error(
          scrub(String(a.error?.message ?? r.status)).slice(0, 160)
        )
      return a
    }
    const ig = String(t.meta.ig_id)
    /** Meta reads the file by itself; a container is used when it is ready. */
    const ready = async (id: string) => {
      for (let i = 0; i < 40; i++) {
        const { status_code: s } = await call(
          id,
          { fields: 'status_code' },
          'GET'
        )
        if (s === 'FINISHED') return id
        if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`container ${s}`)
        await wait(3000)
      }
      throw new Error('container timeout')
    }
    let whole: string
    if (kind === 'story')
      whole = (
        await call(`${ig}/media`, { media_type: 'STORIES', video_url: urls[0] })
      ).id
    else {
      const parts: string[] = []
      for (const u of urls)
        parts.push(
          await ready(
            (
              await call(`${ig}/media`, {
                image_url: u,
                is_carousel_item: 'true',
              })
            ).id
          )
        )
      whole = (
        await call(`${ig}/media`, {
          media_type: 'CAROUSEL',
          children: parts.join(','),
          caption,
        })
      ).id
    }
    await ready(whole)
    return (await call(`${ig}/media_publish`, { creation_id: whole })).id
  },
})
