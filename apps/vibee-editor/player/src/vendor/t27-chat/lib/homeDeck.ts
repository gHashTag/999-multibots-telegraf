// The rules of the main page that need no browser: what a message asks for, what the site knows about it, how a deck is
// made, changed and put into a link. Numbers and words come from specs/chat/home-chat.t27 (lib/homeChat.gen.ts).
import { sketch, type Plan } from './homeAgent'
import { ASK_MAX, FACTS, HEAD_MAX, NEAR, PASTE_MIN, PROMPT, SLIDES, SLIDES_MAX, SLIDES_MIN, THOUGHT_MAX, TITLE_MAX, WORDS, type Lang } from './homeChat.gen'

/** One thing the site says: a lesson, an article, a result. `x` holds extra words to find it by, `p` the lesson of its drawing. */
export type Fact = { id: string; view: string; kind: 'about' | 'lesson' | 'article' | 'result'; t: string; g: string; i: string; o?: string; x?: string; p: string }
export type Slide = { h: string; t: string; p: string }
export type Source = { t: string; u: string }
export type Origin = 'model' | 'site' | 'text'
/** slides[0] is the cover: its `t` is the title. */
export type Deck = { v: 1; lang: Lang; from: Origin; slides: Slide[]; src: Source[]; size?: string }

// ---- words
const STOP = new Set('и в во на о об обо по про для с со к ко из от до за не что как это его ее её их или то же бы а но чем кто где когда мне мы вы нам нас ты он она оно они the a an of to in on for and or is are what how about with from its it this that me my our'.split(' ')) // cyrillic-ok
const ASKED = /(?:презентаци\p{L}*|слайд\p{L}*|доклад\p{L}*|сдела\p{L}*|собер\p{L}*|создай\p{L}*|подготов\p{L}*|нужн\p{L}*|хочу|пожалуйста|presentation|slides?|deck|make|create|build|prepare|please)/giu // cyrillic-ok
const stem = (w: string) => w.replace(/ё/g, 'е').slice(0, w.length > 7 ? 6 : w.length > 5 ? 5 : 4) // cyrillic-ok
export const terms = (s: string) => [...new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w) && (w.length > 2 || /\d/.test(w))).map(stem))]
export const sentences = (s: string) => s.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+(?=[\p{Lu}\d«"(])/u).filter(Boolean)
const cut = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).replace(/[\s,;:–—-]+\S*$/, '') + '…')
const big = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ---- what is asked
// a network or a shape names a size; a size is meant only after "for", "in" or as an adjective, so a deck ABOUT TikTok stays wide
const NETS: [string, string][] = [['9:16', 'reels?|рилс\\p{L}*|сторис|stories|story|shorts|шортс\\p{L}*|tik ?-?tok|тик-?ток\\p{L}*'], ['16:9', 'youtube|ютуб\\p{L}*'], ['4:5', 'instagram|инстаграм\\p{L}*|инст[уаы]|facebook|linkedin'], ['1:1', 'telegram|телеграм\\p{L}*|vk|вк|вконтакте'], ['2:3', 'pinterest|пинтерест\\p{L}*'], ['4:3', 'ipad|проектор\\p{L}*|projector']] // cyrillic-ok
const SHAPES: [string, string][] = [['9:16', 'вертикальн\\p{L}*|vertical'], ['16:9', 'горизонтальн\\p{L}*|horizontal|widescreen'], ['1:1', 'квадратн\\p{L}*|square']] // cyrillic-ok
const BEFORE = '(?:для|под|в формате|формат\\p{L}*|for|in|as)\\s+(?:the\\s+)?', EDGE = '(?![\\p{L}\\d])' // cyrillic-ok
const RATIO = /(?:(?:в\s+)?формат\p{L}*\s+|для\s+|in\s+)?(?<![\d.:])(16[:x×]9|9[:x×]16|4[:x×]5|1[:x×]1|3[:x×]4|2[:x×]3|1\.91[:x×]1|4[:x×]3)(?!\d)/iu // cyrillic-ok
/** The size a message asks for; `bare` takes the name of a network by itself: "TikTok" under a deck that is there. */
export function sizeOf(s: string, bare = false): string | undefined {
  const r = s.match(RATIO)
  if (r) return r[1].replace(/[x×]/iu, ':')
  for (const [id, x] of SHAPES) if (new RegExp(`(?<!\\p{L})(?:${x})${EDGE}`, 'iu').test(s)) return id
  for (const [id, x] of NETS) if (new RegExp(`(?<!\\p{L})${bare ? `(?:${BEFORE})?` : BEFORE}(?:${x})${EDGE}`, 'iu').test(s)) return id
  return undefined
}
const sizeless = (s: string) => [...NETS.map(([, x]) => BEFORE + `(?:${x})`), ...SHAPES.map(([, x]) => `(?:${x})`)].reduce((t, x) => t.replace(new RegExp(`(?<!\\p{L})${x}${EDGE}`, 'giu'), ' '), s.replace(RATIO, ' '))
/** Words about the shape of the deck that is there: "для TikTok", "вертикально", "сделай видео". Nothing else may be asked in them. */
export function shapeAsk(s: string): { size?: string; film: boolean } | null { // cyrillic-ok
  if (s.length > 60 || wantsDeck(s)) return null
  const size = sizeOf(s, true), film = /(?<!\p{L})(?:видео|ролик|mp4|video)(?!\p{L})/iu.test(s) // cyrillic-ok
  const left = NETS.concat(SHAPES).reduce((t, [, x]) => t.replace(new RegExp(`(?<!\\p{L})(?:${BEFORE})?(?:${x})${EDGE}`, 'giu'), ' '), s.replace(RATIO, ' ')).replace(/(?<!\p{L})(?:сделай|скачай|экспорт\p{L}*|сохрани|нужн\p{L}*|теперь|а|и|в|мне|формат\p{L}*|для|под|видео|ролик|mp4|video|make|it|a|the|an|export|save|now|and|as|in|for|format|please|пожалуйста)(?!\p{L})/giu, ' ') // cyrillic-ok
  return (size || film) && !/[\p{L}\d]/u.test(left) ? { size, film } : null
}
export const wantsDeck = (s: string) => /презентаци|слайд|доклад|presentation|slides?\b|\bdeck\b/iu.test(s) // cyrillic-ok
/** Another deck, not a change to a slide of this one. */
export const wantsNew = (s: string) => /презентаци|доклад|presentation|\bdeck\b/iu.test(s) // cyrillic-ok
export const isPaste = (s: string) => s.trim().length >= PASTE_MIN && sentences(s).length >= 3
export const clampSlides = (n: number) => Math.min(SLIDES_MAX, Math.max(SLIDES_MIN, Math.round(n)))
export function countOf(s: string): number {
  const m = s.match(/(\d{1,2})\s*(?:-?х\s*)?(?:слайд|slide)/iu) // cyrillic-ok
  return clampSlides(m ? Number(m[1]) : SLIDES)
}
/** "Сделай презентацию на 5 слайдов о чипах" -> "О чипах" */
export function topicOf(s: string): string {
  const t = sizeless(s.split('\n')[0]).replace(/(?:на|из|of|with|in)?\s*\d{1,2}\s*(?:-?х\s*)?(?:слайд\p{L}*|slides?)/giu, ' ').replace(ASKED, ' ').replace(/\s+/g, ' ') // cyrillic-ok
    .replace(/^[\s:;,.–—-]+|[\s:;,–—-]+$/g, '').replace(/^(?:мне|a|an|the|на тему|по теме|о том,?|про то,?|про|on the topic of|about|on)\s+/iu, '').replace(/^[«"](.*)[»"]$/u, '$1').trim() // cyrillic-ok
  return big(cut(t || s.trim(), TITLE_MAX))
}

// ---- what the site knows
type Row = { f: Fact; w: Map<string, number> }
export type Index = { rows: Row[]; df: Map<string, number> }
export function indexOf(facts: Fact[]): Index {
  const df = new Map<string, number>()
  const rows = facts.map((f) => {
    const w = new Map<string, number>()
    for (const [text, k] of [[f.t, 4], [f.x ?? '', f.kind === 'about' || f.kind === 'result' ? 6 : 3], [f.g, 2], [f.i, 1], [f.o ?? '', 1]] as const) for (const x of terms(text)) w.set(x, Math.max(w.get(x) ?? 0, k))
    for (const x of w.keys()) df.set(x, (df.get(x) ?? 0) + 1)
    return { f, w }
  })
  return { rows, df }
}
/** The facts nearest to the words, best first. A find must answer most of the words that the site knows at all. */
export function find(index: Index, text: string, max = 6, skip: ReadonlySet<string> = new Set()): Fact[] {
  const known = terms(text.replace(ASKED, ' ')).filter((x) => index.df.has(x)), asked = terms(text.replace(ASKED, ' ')).length
  if (!known.length || known.length < asked / 2) return []
  const idf = (x: string) => Math.log(1 + index.rows.length / (index.df.get(x) ?? 1)), whole = known.reduce((s, x) => s + idf(x), 0)
  const hits = index.rows.filter((r) => !skip.has(r.f.id)).map((r) => {
    const met = known.filter((x) => r.w.has(x)), share = met.reduce((s, x) => s + idf(x), 0) / whole
    return { f: r.f, s: met.reduce((s, x) => s + idf(x) * (r.w.get(x) ?? 0), 0) * share * (r.f.kind === 'about' ? 1.15 : 1), share }
  }).filter((h) => h.s > 0 && h.share >= 0.45).sort((a, b) => b.s - a.s)
  return hits.filter((h) => h.s >= hits[0].s * NEAR).slice(0, max).map((h) => h.f)
}
/** "Strong and weak sides": each half is looked for by itself and the finds alternate, so neither side is lost. */
export function findAll(index: Index, topic: string, max = 6): Fact[] {
  const parts = topic.split(/\s+(?:и|and)\s+|,\s*/iu).map((x) => find(index, x, max)).filter((x) => x.length) // cyrillic-ok
  if (parts.length < 2) return find(index, topic, max)
  const out: Fact[] = []
  for (let i = 0; out.length < max && parts.some((p) => p[i]); i++) for (const p of parts) if (p[i] && out.length < max && !out.includes(p[i])) out.push(p[i])
  return out
}
export const hrefOf = (f: Fact, lang: Lang) => `/${lang}/?lesson=${f.id}#v-${f.view}`
export const sourceOf = (f: Fact, lang: Lang): Source => ({ t: f.t, u: hrefOf(f, lang) })

// ---- a deck
/** The picture a slide wears until the agent draws its own: the lesson's, when the slide is about it, else one of the set. */
export function drawing(index: Index | null, text: string, used: Set<string>): string {
  const f = index && find({ rows: index.rows.filter((r) => r.f.p && !used.has(r.f.p)), df: index.df }, text, 1)[0]
  if (!f) return sketch(text, used)
  used.add(f.p)
  return f.p
}
// a line of code, a path, a formula, or a line that leans on the one before it says nothing on a slide of its own
const NOISE = /[_{}=<>\\/|]|\w\(|\bfn\b|\w\.\w{2,4}\b/, LEANS = /^(?:Он|Она|Оно|Они|Его|Её|Их|Это|Этот|Эта|Эти|Там|Поэтому|Но|И|А|It|This|That|These|They|Its|There|So|But|And|He|She)(?=[\s,])/ // cyrillic-ok
/** The thoughts of one find: whole sentences, joined while two fit a slide. The goal of a lesson is a promise, not a fact. */
function thoughts(f: Fact): string[] {
  const all = sentences(f.kind === 'lesson' && f.i ? f.i : `${f.g} ${f.i}`).filter((x) => x.length <= THOUGHT_MAX), clean = all.filter((x) => !NOISE.test(x)), out: string[] = []
  for (const x of clean.length ? clean : all) { const last = out.length - 1; if (last >= 0 && out[last].length + x.length < THOUGHT_MAX * 0.8) out[last] += ` ${x}`; else if (last >= 0 && LEANS.test(x)) continue; else out.push(x) }
  return out.length ? out : [cut(f.g, THOUGHT_MAX)]
}
const thought = (s: string) => cut(s, THOUGHT_MAX)
const head = (s: string, or: string) => (s.length <= HEAD_MAX ? s.replace(/\.$/, '') : or)

/** Whole sentences of the site: one from each find first, then the next from each, kept together by find. */
export function deckFromSite(topic: string, hits: Fact[], n: number, lang: Lang, index: Index): Deck {
  const W = WORDS[lang], used = new Set<string>(), room = n - 1, tail = room >= 4 ? hits.find((f) => f.o) : undefined
  const lines = hits.map(thoughts), taken = hits.map(() => 0)
  for (let left = room - (tail ? 1 : 0), moved = true; left > 0 && moved;) { moved = false; for (let k = 0; k < hits.length && left > 0; k++) if (taken[k] < lines[k].length) { taken[k]++; left--; moved = true } }
  const slides: Slide[] = [{ h: '', t: topic, p: hits[0].p || sketch(topic, used) }]
  used.add(slides[0].p)
  hits.forEach((f, k) => lines[k].slice(0, taken[k]).forEach((x, i) => {
    const p = i === 0 && f.p && !used.has(f.p) ? f.p : drawing(index, x, used)
    used.add(p)
    slides.push({ h: i === 0 ? head(f.t, W.kAbout) : i === 1 ? W.kPoint : W.kFact, t: thought(x), p })
  }))
  if (tail?.o) slides.push({ h: W.kOpen, t: thought(sentences(tail.o)[0]), p: drawing(index, tail.o, used) })
  return { v: 1, lang, from: 'site', slides, src: hits.filter((_, k) => taken[k] > 0).map((f) => sourceOf(f, lang)) }
}
/** The reader's own text: its words stay, only the cuts between slides are ours. */
export function deckFromText(text: string, n: number, lang: Lang, index: Index | null): Deck {
  const lines = text.split('\n').map((x) => x.trim()).filter(Boolean), W = WORDS[lang]
  const first = lines[0] && lines[0].length <= TITLE_MAX && lines.length > 1 ? lines.shift()! : topicOf(sentences(text)[0] ?? text)
  const all = lines.flatMap((x) => sentences(x.replace(/^[-*•\d.)]+\s+/, ''))), want = Math.max(1, Math.min(n - 1, all.length)), used = new Set<string>()
  const groups: string[] = []
  // neighbours join while they fit one slide and there are more of them than slides
  for (const [i, x] of all.entries()) { const last = groups.length - 1; if (last >= 0 && groups.length + (all.length - i) > want && groups[last].length + x.length < THOUGHT_MAX) groups[last] += ' ' + x; else groups.push(x) }
  const title = first.replace(/[.:]$/, '')
  return { v: 1, lang, from: 'text', src: [], slides: [{ h: '', t: title, p: drawing(index, title, used) }, ...groups.slice(0, SLIDES_MAX - 1).map((x) => {
    const m = x.match(/^([^:.!?]{3,46}):\s+(.+)$/s)
    return m ? { h: big(m[1]), t: thought(big(m[2])), p: drawing(index, x, used) } : { h: W.kPoint, t: thought(x), p: drawing(index, x, used) }
  })] }
}
/** "Heading | thought" lines of the model; anything else is not a plan. */
export function planOf(answer: string, n: number): { h: string; t: string }[] | null {
  const rows = answer.split('\n').map((x) => x.replace(/^[\s\-*•#]*(?:\d+[.)]\s*)?/, '').replace(/\*\*/g, '').trim()).map((x) => x.split(/\s*\|\s*/).filter(Boolean)).filter((x) => x.length >= 2)
    .map(([h, ...t]) => ({ h: cut(big(h.replace(/[:.]$/, '')), HEAD_MAX), t: thought(big(t.join(' '))) })).filter((x) => x.t.length > 8)
  return rows.length >= 2 ? rows.slice(0, n - 1) : null
}
/** The slides the agent wrote; `keep` holds the pictures of a deck that is being changed. */
export function deckFromPlan(topic: string, plan: Plan, src: Source[], lang: Lang, keep: Slide[] = []): Deck {
  const used = new Set<string>(), title = cut(plan.title || topic, TITLE_MAX)
  const was = (t: string) => keep.find((s) => s.t === t)?.p
  return { v: 1, lang, from: 'model', src, slides: [{ h: '', t: title, p: keep[0]?.p ?? sketch(`${title} ${topic}`, used) }, ...plan.slides.slice(0, SLIDES_MAX - 1).map((x) => { const t = thought(big(x.t)); return { h: cut(big(x.h.replace(/[:.]$/, '')), HEAD_MAX), t, p: was(t) ?? sketch(`${x.h} ${x.h} ${x.t}`, used) } })] }
}
/** What the agent is given: the finds, best first, each with its name. */
export const factsOf = (hits: Fact[], max: number) => { let out = ''; for (const f of hits) { const x = `${f.t}. ${f.g} ${f.i}`.replace(/\s+/g, ' ').trim(); if (out.length + x.length > max) break; out += `${x}\n` } return out }
export const asJson = (d: Deck) => JSON.stringify({ title: d.slides[0].t, slides: d.slides.slice(1).map((s) => ({ head: s.h, text: s.t })) })
/** The question the route gets: it takes ASK_MAX characters and no more, so the facts fill what is left. */
export function askPlan(topic: string, hits: Fact[], n: number, lang: Lang): string {
  const base = PROMPT[lang].replace('{topic}', cut(topic, 110)).replace('{n}', String(n - 1)), room = ASK_MAX - base.length + '{facts}'.length
  return base.replace('{facts}', () => (hits.length ? cut(hits.map((f) => sentences(f.g)[0] ?? '').filter(Boolean).join(' '), room) : lang === 'ru' ? 'нет, пиши вопросы' : 'none, write questions')).slice(0, ASK_MAX) // cyrillic-ok
}
export function askQuestion(q: string, hits: Fact[], lang: Lang): string {
  const text = cut(q.trim(), ASK_MAX), room = ASK_MAX - text.length - FACTS[lang].length
  return room > 60 && hits.length ? text + FACTS[lang] + cut(hits.map((f) => `${f.t}. ${sentences(f.g)[0] ?? ''}`).join(' '), room) : text
}

// ---- a change in words
export type Edit = { deck: Deck } | { say: keyof typeof WORDS.ru; n?: number } | null
export function edit(deck: Deck, text: string, index: Index | null): Edit {
  const s = text.trim(), N = deck.slides.length, W = WORDS[deck.lang], at = (x: string) => Number(x) - 1, ok = (i: number) => i >= 0 && i < N, missing: Edit = { say: 'noSlide', n: N }
  const withSlides = (slides: Slide[]): Edit => ({ deck: { ...deck, slides } })
  let m = s.match(/^(?:слайд|slide)\s*(\d{1,2})\s*[:—–-]\s*([\s\S]+)$/iu) // cyrillic-ok
  if (m) { const i = at(m[1]), t = m[2].trim(); return ok(i) ? withSlides(deck.slides.map((x, k) => (k === i ? { ...x, t: i === 0 ? cut(t, TITLE_MAX) : thought(t) } : x))) : missing }
  m = s.match(/(?:удали|убери|выкинь|delete|remove|drop)\p{L}*\s+(?:the\s+)?(?:слайд\p{L}*|slide)?\s*(\d{1,2})/iu) // cyrillic-ok
  if (m) { const i = at(m[1]); if (!ok(i) || i === 0) return missing; return N <= SLIDES_MIN ? { say: 'tooFew' } : withSlides(deck.slides.filter((_, k) => k !== i)) }
  m = s.match(/(?:поменяй|переставь|swap)\D*(\d{1,2})\D+(\d{1,2})/iu) // cyrillic-ok
  if (m) { const a = at(m[1]), b = at(m[2]); if (!ok(a) || !ok(b) || a === 0 || b === 0) return missing; const list = [...deck.slides]; [list[a], list[b]] = [list[b], list[a]]; return withSlides(list) }
  m = s.match(/(?:добавь|ещ[её]|add)\p{L}*\s+(?:a\s+)?(?:слайд\p{L}*|slide)\s*(?:(:)|про|об?о?|about|on)?\s*([\s\S]*)$/iu) // cyrillic-ok
  if (m) {
    if (N >= SLIDES_MAX) return { say: 'tooMany' }
    const used = new Set(deck.slides.map((x) => x.p)), t = m[2].trim()
    if (m[1] && t) return withSlides([...deck.slides, { h: W.kPoint, t: thought(big(t)), p: drawing(index, t, used) }])
    const said = new Set(deck.slides.map((x) => x.t)), f = index && t ? find(index, t, 4).find((y) => sentences(y.g).some((z) => !said.has(thought(z)))) : undefined
    if (!f) return { say: 'noTopic' }
    const line = sentences(f.g).find((z) => !said.has(thought(z)))!, src = sourceOf(f, deck.lang)
    return { deck: { ...deck, slides: [...deck.slides, { h: head(f.t, W.kFact), t: thought(line), p: used.has(f.p) ? drawing(index, line, used) : f.p }], src: deck.src.some((x) => x.u === src.u) ? deck.src : [...deck.src, src] } }
  }
  m = s.match(/^(?:назови|название|заголовок|title|call it)\s*[:—–-]?\s*([\s\S]+)$/iu) // cyrillic-ok
  if (m) { const t = cut(m[1].replace(/^[«"]|[»"]$/gu, '').trim(), TITLE_MAX); return withSlides(deck.slides.map((x, k) => (k ? x : { ...x, t }))) }
  if (/^(?:сделай\s+)?(?:короче|покороче|сократи|shorter|make it shorter)[\s.!]*$/iu.test(s)) { // cyrillic-ok
    if (N <= SLIDES_MIN) return { say: 'tooFew' }
    const keep = Math.max(SLIDES_MIN, Math.ceil(N * 0.6)), last = deck.slides[N - 1].h === W.kOpen ? [deck.slides[N - 1]] : []
    return withSlides([...deck.slides.slice(0, keep - last.length), ...last].map((x, k) => (k ? { ...x, t: sentences(x.t)[0] ?? x.t } : x)))
  }
  return null
}

// ---- a deck in a link: JSON, deflated, base64url. It stands after the #, so no server sees it.
const b64 = (u: Uint8Array) => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export async function pack(deck: Deck): Promise<string> {
  const row = JSON.stringify([deck.lang, deck.from, deck.slides.map((s) => [s.h, s.t, s.p]), deck.src.map((s) => [s.t, s.u])])
  const out = new Blob([row]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return b64(new Uint8Array(await new Response(out).arrayBuffer()))
}
