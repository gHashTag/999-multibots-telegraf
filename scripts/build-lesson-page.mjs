/**
 * build-lesson-page.mjs -- the factory's "page" stage for one t27ai lesson,
 * driven through trinity's OWN generator (no second spec parser, no hand
 * HTML): scripts/widget-pages-from-spec.mjs's exported buildTool, fed by the
 * t27_compiler.wasm analyze and the gallery's page words.
 *
 *   node scripts/build-lesson-page.mjs <widget-spec.t27> <out-root> <trinity-site>
 *
 * out-root gets public/widgets/lesson-03/{index.html, lesson-03.t27, card.png}
 * plus the lesson-widget.js renderer the page stamps. Evidence of generation:
 * the page's own comment names the generator and the spec's sha256.
 */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
const bot = join(dirname(fileURLToPath(import.meta.url)), '..')
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [, , specArg, outRootArg, siteArg] = process.argv
if (!specArg || !outRootArg || !siteArg) {
  console.error(
    'usage: build-lesson-page.mjs <widget-spec.t27> <out-root> <trinity-site>'
  )
  process.exit(2)
}
const site = siteArg
const { loadCompiler } = await import(
  join(site, 'scripts/agents-from-specs.mjs')
)
const gen = await import(join(site, 'scripts/widget-pages-from-spec.mjs'))
const analyze = await loadCompiler(
  readFileSync(join(site, 'public/t27/t27_compiler.wasm'))
)

// THE GENERATED COPY: the factory wants the file named <ID>.t27 with module
// widget_<id_underscores>; t27b's `use` resolution wants underscores in the
// file name. One source spec (lesson_03.t27), the factory-named file is
// GENERATED from it here -- like gen/, it is never edited by hand.
const specPath = existsSync(specArg)
  ? specArg
  : specArg.replace(/lesson-(\d)/, 'lesson_$1')
const specText0 = readFileSync(specPath, 'utf8')
const id0 = (specText0.match(/pub const ID : str = "([a-z0-9-]+)";/) || [])[1]
const mod0 = `widget_${id0.replaceAll('-', '_')}`
const specText = specText0.replace(/module [a-z0-9_]+;/, `module ${mod0};`)
const genSpecPath = join(dirname(specPath), `${id0}.t27`)
writeFileSync(genSpecPath, specText)

const { g, problems: gProblems } = gen.galleryWords(analyze, site)
if (gProblems.length) {
  console.error(gProblems.join('\n'))
  process.exit(1)
}

const TMA_LOADER = `// generated alongside the page by build-lesson-page.mjs -- thin shell only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n }
const TABS = [W.SAY_TAB_HOME, W.SAY_TAB_CATALOG, W.SAY_TAB_ORDERS, W.SAY_TAB_PROFILE].filter(Boolean)
let active = 0
const views = []
const head = el('div', null, 'tma-head')
head.append(el('div', W.SAY_BRAND || '', 'tma-brand'))
const title = el('div', W.SAY_TAB_HOME || '', 'tma-title')
head.append(title)
root.append(head)
const body = el('div', null, 'tma-body')
root.append(body)
const bar = el('div', null, 'tma-tabbar')
function show(i) {
  active = i
  title.textContent = TABS[i] || ''
  views.forEach((v, k) => { v.style.display = k === i ? '' : 'none' })
  ;[...bar.children].forEach((b, k) => b.classList.toggle('tma-active', k === i))
}
TABS.forEach((label, i) => {
  const b = el('button', label, 'tma-tab')
  b.type = 'button'
  b.addEventListener('click', () => show(i))
  bar.append(b)
})
root.append(bar)
function view(build) { const v = el('div', null, 'tma-view'); build(v); body.append(v); views.push(v); return v }
view(v => {
  v.append(el('div', W.SAY_GREETING || '', 'tma-greeting'))
  const hero = el('div', null, 'tma-hero')
  hero.append(el('div', W.SAY_HERO_TITLE || '', 'tma-hero-title'))
  hero.append(el('div', W.SAY_HERO_SUB || '', 'tma-hero-sub'))
  const cta = el('button', W.SAY_HERO_CTA || '', 'tma-cta'); cta.type = 'button'
  hero.append(cta)
  v.append(hero)
  const qa = el('div', null, 'tma-qa')
  ;[W.SAY_QA_BOOK, W.SAY_QA_ORDERS, W.SAY_QA_SUPPORT].filter(Boolean).forEach(t => qa.append(el('button', t, 'tma-chip')))
  v.append(qa)
  v.append(el('div', W.SAY_SECTION_POPULAR || '', 'tma-section'))
  const rail = el('div', null, 'tma-rail')
  const n = Number(W.K_POPULAR_CARDS) || 3
  const names = W.SAY_POPULAR || []
  for (let i = 0; i < n; i++) rail.append(el('div', names[i] || '', 'tma-card'))
  v.append(rail)
})
view(v => v.append(el('p', W.SAY_EMPTY_ORDERS || '', 'tma-empty')))
view(v => v.append(el('p', W.SAY_EMPTY_ORDERS || '', 'tma-empty')))
view(v => v.append(el('p', W.SAY_TAB_PROFILE || '', 'tma-empty')))
show(0)
const tabQ = new URLSearchParams(location.search).get('tab')
if (tabQ != null && TABS[Number(tabQ)] != null) { bar.children[Number(tabQ)].click() }
`

const LOADER = `// generated alongside the page by build-lesson-page.mjs -- thin loader only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n }
const fig = el('figure', null, 'ig-answer')
const lab = el('label', W.SAY_ANSWER_LABEL || ''); lab.htmlFor = 'lw-in'
const input = document.createElement('textarea'); input.id = 'lw-in'; input.rows = 8
input.placeholder = 'module answer; ... test law { ... }'
const btn = el('button', W.SAY_CHECK || ''); btn.type = 'button'
const out = el('p', '', 'ig-verdict'); out.setAttribute('aria-live', 'polite')
btn.addEventListener('click', async () => {
  btn.disabled = true; out.classList.remove('ig-pass'); out.textContent = '...'
  try {
    const r = await fetch('/api/lesson/grade', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonNo: Number(W.K_LESSON_NO), source: input.value }) })
    const j = await r.json()
    out.textContent = j.said || (j.ok ? 'ok' : 'not yet')
    if (j.ok) out.classList.add('ig-pass')
  } catch { out.textContent = 'the grade server is unreachable -- the answer is kept in the field' }
  btn.disabled = false
})
fig.append(lab, input, btn, out); root.append(fig)
const q = new URLSearchParams(location.search)
const e2e = q.get('e2e_source')
if (e2e != null) { input.value = e2e; btn.click() }
`
const id = id0
const widgetDir = join(outRootArg, id)

// The card is the .o-built still (t27b -> lesson03.o -> ppm -> png), the
// factory's "card" stage -- not a hand-drawn image.
const png = join(dirname(specArg), `${id.replace('lesson-', 'lesson')}.png`)
if (!existsSync(png)) {
  console.error(`card png missing: ${png} (build the .o card first)`)
  process.exit(1)
}

// The shared trusted renderer is COPIED from the site, never re-written here:
// infographic.js holds no words; the page stamps it through its ?v= mechanism.
mkdirSync(widgetDir, { recursive: true })
for (const shared of ['widget.css', 'infographic.js', 'infographic.css']) {
  copyFileSync(join(site, 'public/widgets', shared), join(outRootArg, shared))
}
if (id0.startsWith('tma-')) {
  const cssPath = join(outRootArg, 'widget.css')
  if (!readFileSync(cssPath, 'utf8').includes('.tma-head')) {
    appendFileSync(cssPath, readFileSync(join(bot, 'public/widgets/tma.css')))
  }
}
copyFileSync(join(site, 'public/favicon.svg'), join(outRootArg, 'favicon.svg'))
copyFileSync(png, join(widgetDir, 'card.png'))
// OG contract: the card is the .o still, resampled to the OG size.
spawnSync('sips', ['-z', '630', '1200', join(widgetDir, 'card.png')])
// tool.js is the THIN LOADER the factory's page contract requires: it imports
// the shared renderer and, new in this contract, posts the pupil's answer to
// the native grade road (t27b on the server). ~30 lines, no words of its own.
writeFileSync(
  join(widgetDir, 'tool.js'),
  id.startsWith('tma-') ? TMA_LOADER : LOADER
)

const out = gen.buildTool({
  file: genSpecPath,
  specText,
  analyze,
  gallery: g,
  root: process.cwd(),
})
if (out.problems.length) {
  console.error(`buildTool: ${out.problems.length} problem(s)`)
  for (const p of out.problems) console.error('  ' + p)
  process.exit(1)
}
// The RU bundle: same contract as the site's i18n (widget ID -> SAY_ words);
// ?lang=ru swaps them in on the page. Missing keys are reported, not silent.
let ru = null
const ruPath = join(bot, 'public/widgets/i18n/ru.json')
if (existsSync(ruPath)) {
  const bundle = JSON.parse(readFileSync(ruPath, 'utf8'))
  const words = bundle.widgets[id]
  if (words) {
    const missing = Object.keys(out.fields).filter(
      k => k.startsWith('SAY_') && !(k in words)
    )
    if (missing.length)
      console.error(`ru: ${id} missing keys: ${missing.join(', ')}`)
    ru = words
  }
}
const page = ru
  ? gen.renderPage(out.fields, g, { ...out.stamps, ru })
  : out.page
writeFileSync(join(widgetDir, 'index.html'), page)
writeFileSync(join(widgetDir, `${id}.t27`), out.publicSpec)
console.log(
  `lesson page: ${widgetDir}/index.html (spec ${out.stamps.specSha.slice(0, 12)}, tests ${out.tests.tests}/${out.tests.asserts} asserts hold)`
)
