/**
 * SOUL.md WRITTEN AHEAD FOR THE PERSON (owner, 2026-12-26: "collect all the
 * data we have about the user and fill in as much as possible for them").
 *
 * Three sources, and only about the caller: our own `users` row, what the Bot
 * API tells about a person who started our bot (bio, business card, personal
 * channel), and the public page of that channel. Private chats are not read.
 *
 * No model writes here. Every line is either the person's own words or a
 * count over their own posts, so a draft never says something they did not.
 * The person sees it, corrects it and saves it; nothing is saved from here.
 */
import { telegramApiFor } from '../telegram-api'
import {
  SOUL_LONG_WORDS,
  SOUL_POSTS_MIN,
  SOUL_SHORT_WORDS,
  type SOUL_SOURCES,
} from '../spec/onboarding-road.gen'
import { telegramBotTokens } from './bot-tokens'
import type { Db } from './road'

export interface SoulDraft {
  who: string
  sell: string
  voice: string
  forbidden: string
  from: Array<(typeof SOUL_SOURCES)[number]>
  channel?: string
}

export interface Facts {
  name?: string
  username?: string
  company?: string
  position?: string
  about?: string
  bio?: string
  business?: string
  channel?: { title: string; username?: string; about?: string }
  posts?: string[]
}

const clean = (v: unknown, max = 400): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/** Joins the parts that say something, each once. */
const join = (parts: string[], by: string): string => {
  const out: string[] = []
  for (const p of parts)
    if (p && !out.some(o => o.toLowerCase().includes(p.toLowerCase())))
      out.push(p)
  return out.join(by)
}

const SAY = {
  ru: {
    channel: (t: string, u?: string) => `Канал «${t}»${u ? ` (@${u})` : ''}`, // cyrillic-ok
    short: 'короткими фразами', // cyrillic-ok
    middle: 'фразами средней длины', // cyrillic-ok
    long: 'длинными, подробными фразами', // cyrillic-ok
    you: 'на ты', // cyrillic-ok
    formal: 'на вы', // cyrillic-ok
    many: 'с эмодзи', // cyrillic-ok
    few: 'с редкими эмодзи', // cyrillic-ok
    none: 'без эмодзи', // cyrillic-ok
    lists: 'списками', // cyrillic-ok
    ask: 'часто с вопросом к читателю', // cyrillic-ok
    as: 'Как в моём канале', // cyrillic-ok
    example: 'Пример', // cyrillic-ok
    plain: 'Просто и по делу, короткими фразами, без канцелярита.', // cyrillic-ok
    forbidden:
      'Обещать результат, цену или срок, которых я не называл. Раскрывать мои личные данные и чужую переписку. Спорить о политике и религии. Выдавать предположение за факт.', // cyrillic-ok
  },
  en: {
    channel: (t: string, u?: string) =>
      `The channel "${t}"${u ? ` (@${u})` : ''}`,
    short: 'in short sentences',
    middle: 'in sentences of medium length',
    long: 'in long, detailed sentences',
    you: '',
    formal: '',
    many: 'with emoji',
    few: 'with a rare emoji',
    none: 'without emoji',
    lists: 'in lists',
    ask: 'often with a question to the reader',
    as: 'As in my channel',
    example: 'Example',
    plain: 'Plain and to the point, short sentences, no officialese.',
    forbidden:
      'Promise a result, a price or a date I did not name. Reveal my personal data or other people’s messages. Argue about politics and religion. State a guess as a fact.',
  },
}

/** How the person writes, counted over their own posts. Empty when there are too few. */
export function voiceOf(posts: string[], lang: 'ru' | 'en'): string {
  const say = SAY[lang]
  const texts = posts.filter(p => p.trim().length > 30)
  if (texts.length < SOUL_POSTS_MIN) return ''
  const all = texts.join('\n')
  const sentences = all.split(/[.!?…]+\s|\n+/).filter(s => /\p{L}/u.test(s))
  const words = all.match(/\p{L}[\p{L}'’-]*/gu)?.length ?? 0
  const mean = words / Math.max(1, sentences.length)
  const emoji =
    (all.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) / texts.length
  const count = (re: RegExp) => all.match(re)?.length ?? 0
  // cyrillic-ok-next-line: the two ways to address a reader in Russian
  const you = count(/(?<!\p{L})(ты|тебе|тебя|твой|твоя|твои)(?!\p{L})/giu)
  // cyrillic-ok-next-line: the formal one
  const formal = count(/(?<!\p{L})(вы|вам|вас|ваш|ваша|ваши)(?!\p{L})/giu)
  const share = (re: RegExp) =>
    texts.filter(t => re.test(t)).length / texts.length
  const traits = [
    mean <= SOUL_SHORT_WORDS
      ? say.short
      : mean >= SOUL_LONG_WORDS
        ? say.long
        : say.middle,
    you > formal ? say.you : formal > you ? say.formal : '',
    emoji >= 2 ? say.many : emoji > 0 ? say.few : say.none,
    share(/^\s*(?:[-•–—*]|\d+[.)])\s/m) >= 0.3 ? say.lists : '',
    share(/\?/) >= 0.5 ? say.ask : '',
  ].filter(Boolean)
  const example = sentences
    .map(s => clean(s, 200))
    .find(s => s.length >= 25 && s.length <= 140 && !/https?:|@|#/.test(s))
  return `${say.as}: ${traits.join(', ')}.${example ? ` ${say.example}: «${example}».` : ''}`
}

export function draftOf(f: Facts, lang: 'ru' | 'en'): SoulDraft {
  const say = SAY[lang]
  const handle = f.username ? `@${f.username}` : ''
  const intro = [f.name, handle && (f.name ? `(${handle})` : handle)]
    .filter(Boolean)
    .join(' ')
  const work = join([clean(f.position, 120), clean(f.company, 120)], ', ')
  const channel = f.channel?.title
    ? say.channel(clean(f.channel.title, 120), f.channel.username)
    : ''
  const from = new Set<SoulDraft['from'][number]>()
  if (work || f.about) from.add('bot')
  if (f.bio || f.business || intro) from.add('profile')
  if (channel) from.add('channel')
  const voice = voiceOf(f.posts ?? [], lang)
  return {
    who: join([intro, work, clean(f.bio)], '. ').slice(0, 600),
    sell: join(
      [clean(f.business), clean(f.about), clean(f.channel?.about), channel],
      '. '
    ).slice(0, 800),
    voice: voice || say.plain,
    forbidden: say.forbidden,
    from: [...from],
    ...(f.channel?.username ? { channel: f.channel.username } : {}),
  }
}

const ENTITY: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  '#33': '!',
  '#036': '$',
  nbsp: ' ',
}

/** The texts of the posts on the public page of a channel (t.me/s/<name>). */
export function postsOf(html: string): string[] {
  const found = html.matchAll(
    /<div class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/g
  )
  return [...found].map(m =>
    m[1]
      .replace(/<br\s*\/?>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&(#?\w+);/g, (all, e: string) => ENTITY[e] ?? all)
      .trim()
  )
}

export async function collect(
  db: Db,
  id: string,
  send: typeof fetch = fetch
): Promise<Facts> {
  const facts: Facts = {}
  let own = ''
  try {
    const { rows } = await db.query(
      'SELECT * FROM users WHERE telegram_id::text = $1 LIMIT 1',
      [id]
    )
    const u = rows[0] ?? {}
    own = clean(u.bot_name).toLowerCase()
    facts.name = clean(
      [u.first_name, u.last_name].filter(Boolean).join(' '),
      120
    )
    facts.username = clean(u.username, 40)
    facts.company = clean(u.company)
    facts.position = clean(u.position)
    facts.about = clean(u.designation)
  } catch {
    // The row is one source of three.
  }
  const ask = async (token: string, chat: string): Promise<any> => {
    try {
      const r = await send(
        `${telegramApiFor(token)}/getChat?chat_id=${encodeURIComponent(chat)}`,
        { signal: AbortSignal.timeout(4000) }
      )
      return r.ok ? ((await r.json()) as { result?: unknown }).result : null
    } catch {
      return null
    }
  }
  // Only a bot the person has started may ask; all of them at once, one answer is enough.
  const answers = await Promise.all(
    telegramBotTokens().map(async token => ({
      token,
      chat: await ask(token, id),
    }))
  )
  const known = answers.filter(a => a.chat)
  const best = known.find(a => a.chat.bio || a.chat.personal_chat) ?? known[0]
  if (!best) return facts
  const chat = best.chat
  facts.name =
    clean([chat.first_name, chat.last_name].filter(Boolean).join(' '), 120) ||
    facts.name
  facts.username = clean(chat.username, 40) || facts.username
  facts.bio = clean(chat.bio)
  facts.business = join(
    [
      clean(chat.business_intro?.title),
      clean(chat.business_intro?.message),
      clean(chat.business_location?.address),
    ],
    '. '
  )
  // The channel the person put into the profile, else the first public one named in the bio.
  const named =
    chat.personal_chat?.username ??
    /(?:@|t\.me\/)([A-Za-z]\w{4,31})/.exec(facts.bio)?.[1]
  if (chat.personal_chat?.title)
    facts.channel = {
      title: clean(chat.personal_chat.title, 120),
      username: chat.personal_chat.username,
    }
  if (
    named &&
    named.toLowerCase() !== facts.username?.toLowerCase() &&
    named.toLowerCase() !== own
  ) {
    const [full, page] = await Promise.all([
      ask(best.token, `@${named}`),
      send(`https://t.me/s/${named}`, { signal: AbortSignal.timeout(5000) })
        .then(r => (r.ok ? r.text() : ''))
        .catch(() => ''),
    ])
    if (full?.type === 'channel') {
      facts.channel = {
        title: clean(full.title, 120),
        username: named,
        about: clean(full.description),
      }
      facts.posts = postsOf(page)
    }
  }
  return facts
}
