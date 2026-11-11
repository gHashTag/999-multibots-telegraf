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

const LOADER = `// generated alongside the page by build-lesson-page.mjs -- thin loader only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text) => { const n = document.createElement(tag); if (text != null) n.textContent = String(text); return n }
const fig = el('figure'); fig.className = 'ig-flow'
const lab = el('label', W.SAY_ANSWER_LABEL || ''); lab.htmlFor = 'lw-in'
const input = document.createElement('textarea'); input.id = 'lw-in'; input.rows = 8
input.placeholder = 'module answer; ... test law { ... }'
const btn = el('button', W.SAY_CHECK || '')
const out = el('p', ''); out.setAttribute('aria-live', 'polite')
btn.addEventListener('click', async () => {
  btn.disabled = true; out.textContent = '...'
  try {
    const r = await fetch('/api/lesson/grade', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonNo: Number(W.K_LESSON_NO), source: input.value }) })
    const j = await r.json()
    out.textContent = j.said || ''
  } catch { out.textContent = 'grade server unreachable' }
  btn.disabled = false
})
fig.append(lab, input, btn, out); root.append(fig)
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
copyFileSync(join(site, 'public/favicon.svg'), join(outRootArg, 'favicon.svg'))
copyFileSync(png, join(widgetDir, 'card.png'))
// OG contract: the card is the .o still, resampled to the OG size.
spawnSync('sips', ['-z', '630', '1200', join(widgetDir, 'card.png')])
// tool.js is the THIN LOADER the factory's page contract requires: it imports
// the shared renderer and, new in this contract, posts the pupil's answer to
// the native grade road (t27b on the server). ~30 lines, no words of its own.
writeFileSync(join(widgetDir, 'tool.js'), LOADER)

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
writeFileSync(join(widgetDir, 'index.html'), out.page)
writeFileSync(join(widgetDir, `${id}.t27`), out.publicSpec)
console.log(
  `lesson page: ${widgetDir}/index.html (spec ${out.stamps.specSha.slice(0, 12)}, tests ${out.tests.tests}/${out.tests.asserts} asserts hold)`
)
