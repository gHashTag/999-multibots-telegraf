/**
 * THE PICTURE FOR A STORY, nine by sixteen, and the code alone. The dust is
 * drawn from the link, so the same person always gets the same sky; the code
 * stands clear of the zones the apps cover with their buttons.
 */
import { MARK_BOX, MARK_PETALS } from '@/components/Kit/mark'
import { QUIET_ZONE, qrModules } from '@/components/Profile/qrMatrix'
import {
  DUST,
  QR_ALONE,
  QR_SIDE,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
} from '../../../packages/vibee-atoms/src/invite-links'

const sans = 'Outfit, system-ui, sans-serif'
const mono = "'JetBrains Mono', ui-monospace, Menlo, monospace"

const board = (w: number, h: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')
  const png = () =>
    new Promise<Blob>((ok, no) =>
      canvas.toBlob(b => (b ? ok(b) : no(new Error('png'))), 'image/png')
    )
  return { c, png }
}

/** Black on white, with the light border a reader needs. */
function code(
  c: CanvasRenderingContext2D,
  link: string,
  x: number,
  y: number,
  side: number,
  round: number
) {
  const grid = qrModules(link)
  const n = grid.length + QUIET_ZONE * 2
  // Whole pixels, or a phone sees grey seams between the squares.
  const step = Math.floor(side / n)
  const from = Math.floor((side - step * grid.length) / 2)
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.roundRect(x, y, side, side, round)
  c.fill()
  c.fillStyle = '#000000'
  grid.forEach((row, j) =>
    row.forEach((dark, i) => {
      if (dark) c.fillRect(x + from + i * step, y + from + j * step, step, step)
    })
  )
}

export async function qrPng(link: string): Promise<Blob> {
  const { c, png } = board(QR_ALONE, QR_ALONE)
  code(c, link, 0, 0, QR_ALONE, 0)
  return png()
}

const seeded = (text: string) => {
  let h = 2166136261
  for (const x of text) h = Math.imul(h ^ x.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
}

export interface StoryWords {
  title: string
  line: string
  free: string
  aim: string
}
export async function storyPng(link: string, words: StoryWords): Promise<Blob> {
  await Promise.all(
    [`700 96px Outfit`, `500 40px Outfit`, `500 34px 'JetBrains Mono'`].map(f =>
      document.fonts?.load(f, words.title).catch(() => [])
    )
  )
  const { c, png } = board(STORY_W, STORY_H)
  c.fillStyle = '#000000'
  c.fillRect(0, 0, STORY_W, STORY_H)

  // A band of dust across the whole height, thicker towards its middle.
  const next = seeded(link)
  for (let i = 0; i < DUST; i++) {
    const t = next()
    const off = (next() + next() + next() - 1.5) * STORY_W * 0.62
    const x = STORY_W * (0.12 + 0.76 * t) + off
    const y = STORY_H * t
    // No grain on a word: it reads as a wrong letter.
    if (y > 480 && y < 780 && Math.abs(x - STORY_W / 2) < 460) continue
    const r = 0.7 + next() ** 6 * 4
    c.globalAlpha = 0.2 + next() * 0.7
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1

  const cx = STORY_W / 2
  const mark = 190
  const [bx, by, bw] = MARK_BOX.split(' ').map(Number)
  c.save()
  c.translate(cx - mark / 2, SAFE_TOP + 20)
  c.scale(mark / bw, mark / bw)
  c.translate(-bx, -by)
  c.fillStyle = '#ffffff'
  for (const d of MARK_PETALS) c.fill(new Path2D(d))
  c.restore()

  c.textAlign = 'center'
  const write = (
    text: string,
    y: number,
    weight: number,
    size: number,
    family: string,
    tone: string
  ) => {
    let s = size
    do c.font = `${weight} ${s}px ${family}`
    while (c.measureText(text).width > STORY_W - 160 && (s -= 2) > 20)
    // The words stay readable over the dust.
    c.shadowColor = '#000000'
    c.shadowBlur = 24
    c.fillStyle = tone
    c.fillText(text, cx, y)
    c.shadowBlur = 0
  }
  const qrTop = 830
  write(words.title, 590, 700, 96, sans, '#ffffff')
  write(words.line, 668, 500, 44, sans, '#d0d0d0')
  write(words.free, 740, 500, 40, sans, '#a6a6a6')
  code(c, link, cx - QR_SIDE / 2, qrTop, QR_SIDE, 48)
  const low = STORY_H - SAFE_BOTTOM
  write(
    words.aim,
    Math.min(low - 22, qrTop + QR_SIDE + 78),
    500,
    34,
    mono,
    '#ffffff'
  )
  return png()
}
