/**
 * Folds the entrance of every client door into one file: public/door/<id>.html.
 *   node scripts/build-door.mjs
 * The words come from welcome-doors.t27, never from here.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const at = path => join(ROOT, path)
// Vite brings esbuild along; `require` also finds it through NODE_PATH.
const { build } = createRequire(at('package.json'))('esbuild')
const base = {
  bundle: true,
  write: false,
  jsx: 'automatic',
  alias: { '@': at('src') },
  nodePaths: (process.env.NODE_PATH ?? '').split(':').filter(Boolean),
  logLevel: 'error',
}

const facts = await build({
  ...base,
  platform: 'node',
  format: 'cjs',
  absWorkingDir: ROOT,
  stdin: {
    resolveDir: at('src'),
    loader: 'tsx',
    contents: `
      import { renderToStaticMarkup } from 'react-dom/server'
      import { Bot, Building2, CalendarDays, Clapperboard, Inbox, MessageCircle, PenLine, Star } from 'lucide-react'
      import { DOOR_IDS, doorOf, doorStart } from '../../packages/vibee-atoms/src/welcome-doors'
      import { slidesOf } from './components/Welcome/stageDraw'
      import { PER_MONTH, START, BACK } from './components/Welcome/stageWords'
      import { allAgentsPrice } from './components/Agents/onePrice'
      import { rosette } from './components/Kit/guilloche'
      const icons = { bot: Bot, building: Building2, calendar: CalendarDays, film: Clapperboard, inbox: Inbox, message: MessageCircle, pen: PenLine, star: Star }
      const mark = name => { const I = icons[name]; return renderToStaticMarkup(<I />).replace(/^<svg[^>]*>/, '').replace(/<\\/svg>$/, '') }
      const say = (door, l) => ({
        title: door.title[l], start: START[l], back: BACK[l],
        slides: slidesOf(door, l, allAgentsPrice(l), PER_MONTH[l]).map((s, i) => ({ ...s, mark: mark(s.icon), rings: i ? undefined : rosette('t27-' + door.id).map(d => d.replace(/\\d+\\.\\d+/g, n => String(Math.round(n * 10) / 10))) })),
      })
      export const doors = DOOR_IDS.filter(id => id !== 't27').map(doorOf).map(d => ({ id: d.id, data: { start: 'https://t.me/t27ai_bot?startapp=' + doorStart(d.id), say: { en: say(d, 'en'), ru: say(d, 'ru') } } }))
    `,
  },
})
const box = { exports: {} }
new Function('module', 'exports', 'require', facts.outputFiles[0].text)(
  box,
  box.exports,
  createRequire(at('package.json'))
)

const page = await build({
  ...base,
  entryPoints: [at('src/embed/door.ts')],
  format: 'iife',
  minify: true,
  charset: 'ascii',
})
const safe = text => text.replace(/<\/(script)/gi, '<\\/$1')
const ascii = text =>
  text.replace(
    /[^\x20-\x7e\n]/g,
    c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
  )
const css = readFileSync(at('src/embed/door.css'), 'utf8')
const dust = readFileSync(at('public/kit/dust.js'), 'utf8')

mkdirSync(at('public/door'), { recursive: true })
for (const { id, data } of box.exports.doors) {
  const html = `<!doctype html>
<!-- Made by apps/vibee-editor/player/scripts/build-door.mjs from welcome-doors.t27: do not edit. -->
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<title>T27</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>${css}</style>
</head>
<body>
<main class="cosmic">
<div class="cosmic__screen">
<h1></h1>
<div class="cosmic__plate" aria-hidden="true"><svg class="nn-dust" viewBox="0 0 100 100"></svg></div>
<div class="cosmic__words"></div>
<a class="cosmic__go" href="${data.start}"></a>
<a class="cosmic__back" href="/"></a>
</div>
</main>
<script>window.T27_DOOR=${safe(ascii(JSON.stringify(data)))}</script>
<script>${safe(ascii(dust))}</script>
<script>${safe(page.outputFiles[0].text)}</script>
</body>
</html>
`
  const file = at(`public/door/${id}.html`)
  writeFileSync(file, html)
  console.log(`${id}.html ${Math.round(html.length / 1024)} KB`)
}
