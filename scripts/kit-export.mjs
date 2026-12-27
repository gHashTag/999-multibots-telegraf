#!/usr/bin/env node
/**
 * THE APP'S KIT, HANDED TO THE UI KIT PAGE (t27.ai/#/uikit).
 *
 *   node scripts/kit-export.mjs OUT.json
 *
 * One file with everything the page needs to draw the app's controls and star
 * particles without a copy of its own: the stylesheet (kit-controls.t27), the
 * marks (kit-dust.t27), the headings of the profile (profile-rooms.t27) as the
 * app itself builds them, and the two specs word for word.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readGen, sheetOf } from './kit-sheet.mjs'

const EDITOR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../apps/vibee-editor'
)
const PLAYER = join(EDITOR, 'player')
const SPECS = join(EDITOR, 'packages/vibee-atoms/src/spec')
const esbuild = createRequire(join(PLAYER, 'package.json'))('esbuild')

const built = await esbuild.build({
  stdin: {
    resolveDir: join(PLAYER, 'src'),
    loader: 'ts',
    contents: `export { markInside } from './components/Kit/dustMarks'
export { wordInside } from './components/Kit/letters'
export { MARKS, MARK_SIDE, BOARD } from './spec/kit-dust.gen'
export { ROOMS, ROOM_MARK } from '../../packages/vibee-atoms/src/spec/profile-rooms.gen'`,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  absWorkingDir: PLAYER,
  logLevel: 'error',
})
const code = built.outputFiles[0].text
const app = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
)
const text = file => readFileSync(file, 'utf8')
// The dictionary needs a browser to run, so its words are read as text: the
// English block stands first, the Russian one second.
const dictionary = text(join(PLAYER, 'src/atoms/language.ts'))
function say(key) {
  const found = [...dictionary.matchAll(new RegExp(`'${key}': '([^']+)'`, 'g'))]
  if (found.length !== 2)
    throw new Error(`${key}: ${found.length} words, not 2`)
  return { en: found[0][1], ru: found[1][1] }
}
const out = {
  css: await sheetOf(await readGen(join(SPECS, 'kit-controls.gen.ts')), {
    kitOnly: true,
  }),
  side: app.MARK_SIDE,
  board: app.BOARD,
  marks: [
    { id: 'tri', name: 'T27', body: app.markInside('tri') },
    ...app.MARKS.map(([id, name]) => ({ id, name, body: app.markInside(id) })),
  ],
  headings: app.ROOMS.map((id, i) => {
    const { en, ru } = say(`profile\\.room\\.${id}`)
    const draw = word => ({
      word,
      body: app.wordInside(word, app.markInside(app.ROOM_MARK[i])),
    })
    return { id, en: draw(en), ru: draw(ru) }
  }),
  specs: {
    'kit-controls.t27': text(join(SPECS, 'kit-controls.t27')),
    'kit-dust.t27': text(join(PLAYER, 'src/spec/kit-dust.t27')),
  },
}
if (!process.argv[2]) throw new Error('usage: kit-export.mjs OUT.json')
writeFileSync(resolve(process.argv[2]), JSON.stringify(out, null, 1) + '\n')
console.log(
  `${out.marks.length} marks, ${out.headings.length} headings, ${out.css.split('\n').length} lines of the look`
)
