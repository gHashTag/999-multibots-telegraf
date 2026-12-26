// The agent of the main page: who answers, what is sent, and how a picture of its hand becomes strokes for the dust.
// Law: specs/chat/home-agent.t27 (models, prompts, limits) and home-drawings.t27 (the set for a slide with no picture).
// Three doors, tried in this order: the agent gate of the site, which walks the rungs of the T27 ladder; Claude, when the
// page is an artifact on claude.ai; the old route of the course helper, which can only write a plan and answer.
import { chatConfig } from '../src/config'
import { DRAWINGS, GATE_PATH, LANGUAGES, LIMITS, NO_FACTS, TELL } from './homeAgent.gen'
import { ask as course } from './homeApi'
import type { Lang } from './homeChat.gen'

export type Task = keyof typeof TELL
export type Job = { task: Task; lang: Lang; topic: string; n?: number; facts?: string; deck?: string }
export type Reply = { text: string; model: string; rung: string; sources: { t: string; u: string }[] }
export type Door = 'gate' | 'claude' | 'none'
type Sample = ((input: string, opts?: Record<string, unknown>) => Promise<{ text: string; sources?: { url: string; title: string }[] }>) & { limits?: () => Promise<{ webSearch?: boolean }> }
type Host = { use: (name: string) => Promise<unknown> }

/** The same words the gate builds from the same spec. */
export function tellOf(j: Job): string {
  const fill: Record<string, string> = { topic: j.topic.slice(0, LIMITS.TOPIC_MAX), n: String(j.n ?? 0), language: LANGUAGES[j.lang], facts: (j.facts ?? '').slice(0, LIMITS.FACTS_MAX) || NO_FACTS, deck: (j.deck ?? '').slice(0, LIMITS.DECK_MAX) }
  return TELL[j.task].replace(/\{(topic|n|language|facts|deck)\}/g, (_, k: string) => fill[k])
}

// ---- the doors
function host(): Host | null {
  for (const w of [() => window, () => window.parent, () => window.top!]) try { const c = (w() as unknown as { claude?: Host }).claude; if (c && typeof c.use === 'function') return c } catch { /* a foreign parent */ }
  return null
}
const soon = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), ms))])
export const capability = async (name: string): Promise<unknown> => { const h = host(); return h ? soon(h.use(name).catch(() => null), 8000) : null }
let door: Promise<{ door: Door; up: Record<string, boolean> }> | null = null
export const findDoor = () => (door ??= (async () => {
  if (host()) return { door: (await capability('sample')) ? 'claude' : 'none', up: {} } as const
  if (chatConfig.offline) return { door: 'none', up: {} } as const
  try {
    const r = await fetch(`${chatConfig.apiBase}${GATE_PATH}/models`, { credentials: 'omit', signal: AbortSignal.timeout(8000) })
    const j = r.ok ? ((await r.json()) as { ok?: boolean; models?: { id: string; up: boolean }[] }) : null
    if (j?.ok && Array.isArray(j.models)) return { door: 'gate', up: Object.fromEntries(j.models.map((m) => [m.id, !!m.up])) } as const
  } catch { /* the gate is not there yet */ }
  return { door: 'none', up: {} } as const
})())

export async function run(job: Job, model: string, signal?: AbortSignal): Promise<Reply | null> {
  const { door: way } = await findDoor(), text = tellOf(job)
  if (way === 'claude') {
    const sample = (await capability('sample')) as Sample | null
    if (!sample) return null
    const opts = { signal, modelTier: model === 'deep' ? 'complex' : 'default' }
    const search = (job.task === 'plan' || job.task === 'ask') && !!(await sample.limits?.().catch(() => null))?.webSearch
    for (const more of search ? [{ webSearch: true }, {}] : [{}]) try {
      const r = await sample(text, { ...opts, ...more })
      if (r.text.trim()) return { text: r.text, model: 'Claude', rung: 'claude.ai', sources: (r.sources ?? []).filter((s) => /^https?:\/\//.test(s.url)).slice(0, 8).map((s) => ({ t: s.title || s.url, u: s.url })) }
    } catch (e) { if (signal?.aborted || (e as { code?: string }).code !== 'invalid_request') return null }
    return null
  }
  if (way === 'gate') try {
    const r = await fetch(`${chatConfig.apiBase}${GATE_PATH}/run`, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...job, model }), signal: AbortSignal.any([AbortSignal.timeout(LIMITS.TOTAL_MS + 8000), ...(signal ? [signal] : [])]) })
    const j = (await r.json()) as { ok?: boolean; text?: string; model?: string; rung?: string }
    if (j.ok && j.text?.trim()) return { text: j.text, model: j.model ?? '', rung: j.rung ?? '', sources: [] }
  } catch { return null }
  return null
}
/** The course helper, when there is no gate: its own prompt, six hundred characters, and no drawings. */
export const lastResort = (message: string, title: string, turn: number) => course(message, title, turn)

// ---- what a model wrote -> slides
export type Plan = { title: string; slides: { h: string; t: string }[] }
export function readPlan(text: string): Plan | null {
  const from = text.indexOf('{'), to = text.lastIndexOf('}')
  if (from < 0 || to <= from) return null
  let j: { title?: unknown; slides?: unknown }
  try { j = JSON.parse(text.slice(from, to + 1)) } catch { try { j = JSON.parse(text.slice(from, to + 1).replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001f]+/g, ' ')) } catch { return null } }
  const word = (x: unknown) => (typeof x === 'string' ? x.replace(/\*\*|[`#]/g, '').replace(/\s+/g, ' ').trim() : '')
  const slides = (Array.isArray(j.slides) ? j.slides : []).map((s: Record<string, unknown>) => ({ h: word(s?.head), t: word(s?.text) })).filter((s) => s.t.length > 3)
  return slides.length >= 2 ? { title: word(j.title), slides } : null
}

// ---- a drawing -> "~stroke|*solid stroke|...": path data only, so nothing in a link can be markup
const SAFE = /^[MmLlHhVvCcSsQqTtAaZz0-9 .,eE+-]+$/, r1 = (x: number) => String(Math.round(x * 10) / 10)
const circle = (x: number, y: number, a: number, b: number) => `M${r1(x)} ${r1(y - b)}a${r1(a)} ${r1(b)} 0 1 0 .1 0Z`
function strokeOf(el: Element): string {
  const n = (k: string) => { const v = parseFloat(el.getAttribute(k) ?? '0'); return Number.isFinite(v) ? v : 0 }
  switch (el.localName) {
    case 'path': return (el.getAttribute('d') ?? '').replace(/\s+/g, ' ').replace(/(\.\d\d)\d+/g, '$1').trim()
    case 'line': return `M${r1(n('x1'))} ${r1(n('y1'))}L${r1(n('x2'))} ${r1(n('y2'))}`
    case 'circle': return n('r') > 0 ? circle(n('cx'), n('cy'), n('r'), n('r')) : ''
    case 'ellipse': return n('rx') > 0 && n('ry') > 0 ? circle(n('cx'), n('cy'), n('rx'), n('ry')) : ''
    case 'rect': return n('width') > 0 && n('height') > 0 ? `M${r1(n('x'))} ${r1(n('y'))}h${r1(n('width'))}v${r1(n('height'))}h${r1(-n('width'))}Z` : ''
    case 'polyline': case 'polygon': { const p = (el.getAttribute('points') ?? '').match(/-?[\d.]+/g)?.map(Number) ?? []; return p.length >= 4 ? `M${p.slice(0, p.length - (p.length % 2)).map(r1).join(' ')}${el.localName === 'polygon' ? 'Z' : ''}` : '' }
    default: return ''
  }
}
/** The pictures of an answer, one for each <svg>, in order; null where a picture cannot be read or holds too little. */
export function readDrawings(text: string): (string | null)[] {
  const bench = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  bench.setAttribute('viewBox', '0 0 120 80'); bench.style.cssText = 'position:absolute;width:120px;height:80px;visibility:hidden;pointer-events:none'
  document.body.append(bench)
  try {
    return (text.match(/<svg[\s\S]*?<\/svg>/gi) ?? []).map((x) => {
      const doc = new DOMParser().parseFromString(x, 'text/html').querySelector('svg')
      const strokes = [...(doc?.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect') ?? [])].filter((e) => !e.closest('[transform],defs,clipPath,mask')).slice(0, 24).flatMap((e) => {
        const d = strokeOf(e)
        if (!d || d.length > 700 || !SAFE.test(d) || !/^[Mm]/.test(d)) return []
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); bench.append(p)
        const b = p.getBBox(), out = b.x < -30 || b.y < -30 || b.x + b.width > 150 || b.y + b.height > 110, whole = b.width > 116 && b.height > 76, fill = e.getAttribute('fill')
        if (out || whole || (!b.width && !b.height)) { p.remove(); return [] }
        return [(fill && fill !== 'none' && b.width * b.height < 900 ? '*' : '') + d]
      })
      const all = strokes.length ? bench.getBBox() : { width: 0, height: 0 }
      bench.replaceChildren()
      return strokes.length >= 2 && all.width > 24 && all.height > 20 ? `~${strokes.join('|')}`.slice(0, 5000).replace(/\|[^|]*$/, (tail) => (strokes.join('|').length > 4999 ? '' : tail)) : null
    })
  } finally { bench.remove() }
}
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
/** A picture of the set for these words; no picture twice while others are left. */
export function sketch(text: string, used: Set<string>): string {
  const said = words(text), best = DRAWINGS.map((d, i) => ({ d, i, s: used.has(d.name) ? -1 : d.calls.reduce((s, c) => s + (said.some((w) => (c.length > 3 ? w.startsWith(c) : w === c)) ? c.length : 0), 0) })).sort((a, b) => b.s - a.s || a.i - b.i)
  const plain = ['bulb', 'list', 'people', 'flag', 'globe', 'chart', 'book', 'clock', 'pin', 'key', 'scales', 'sun'].find((n) => !used.has(n))
  const pick = best[0].s > 0 ? best[0].d : DRAWINGS.find((d) => d.name === plain) ?? best[0].d
  used.add(pick.name)
  return `~${pick.d}`
}
