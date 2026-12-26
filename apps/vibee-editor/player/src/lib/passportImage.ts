/**
 * The passport card as a PNG, drawn on a canvas: the same facts as the card on
 * the screen, at a size that survives being posted.
 */
import { braid, rosette } from '@/components/Kit/guilloche'
import { QUIET_ZONE, qrDrawing, qrModules } from '@/components/Profile/qrMatrix'
import {
  passportInitials,
  passportMachineLines,
} from '../../../packages/vibee-atoms/src/digital-passport'

export interface CardImage {
  title: string
  name: string
  username: string | null
  number: string
  issuedAt: string
  rows: Array<[label: string, value: string]>
  photo: Blob | null
  link: string | null
}

const width = 1600
const height = 1008
const sans = 'Outfit, system-ui, sans-serif'
const mono = "'JetBrains Mono', ui-monospace, Menlo, monospace"

export async function passportPng(card: CardImage): Promise<Blob> {
  await document.fonts?.ready
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')

  const write = (
    text: string,
    x: number,
    y: number,
    font: string,
    color: string,
    max: number
  ) => {
    c.font = font
    c.fillStyle = color
    let line = text
    while (line && c.measureText(line).width > max)
      line = `${[...line.replace(/…$/, '')].slice(0, -1).join('')}…`
    c.fillText(line, x, y)
  }

  c.fillStyle = '#000'
  c.fillRect(0, 0, width, height)
  const metal = () => {
    const g = c.createLinearGradient(0, 0, width, height)
    for (const [at, tone] of [
      [0, '#f8f8f8'],
      [0.3, '#3a3a3a'],
      [0.7, '#a8b0ba'],
      [1, '#f8f8f8'],
    ] as const)
      g.addColorStop(at, tone)
    return g
  }
  const pad = 96
  c.strokeStyle = metal()
  c.lineWidth = 3
  c.beginPath()
  c.roundRect(24, 24, width - 48, height - 48, 40)
  c.stroke()

  write(card.title, pad, 122, `500 26px ${mono}`, '#a6a6a6', 900)
  c.textAlign = 'right'
  write('T27', width - pad, 122, `500 26px ${mono}`, '#a6a6a6', 200)
  c.textAlign = 'left'

  // The face in its engraving. The lines fade before they reach a word.
  const r = 150
  const cx = pad + r
  const cy = 410
  c.save()
  c.beginPath()
  c.roundRect(26, 26, width - 52, height - 52, 38)
  c.clip()
  c.translate(cx, cy)
  const zoom = r / 62
  c.scale(zoom, zoom)
  c.lineWidth = 0.34
  const own = c.createRadialGradient(0, 0, r / zoom, 0, 0, (r * 1.64) / zoom)
  own.addColorStop(0, '#b0b0b0ff')
  own.addColorStop(0.5, '#6a6a6acc')
  own.addColorStop(1, '#6a6a6a00')
  c.strokeStyle = own
  for (const d of rosette(card.number)) c.stroke(new Path2D(d))
  c.restore()

  c.fillStyle = '#000'
  c.beginPath()
  c.arc(cx, cy, r + 9, 0, Math.PI * 2)
  c.fill()
  c.save()
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.clip()
  c.fillStyle = '#0a0a0a'
  c.fillRect(cx - r, cy - r, r * 2, r * 2)
  if (card.photo) {
    const img = await createImageBitmap(card.photo)
    const k = Math.max((r * 2) / img.width, (r * 2) / img.height)
    const w = img.width * k
    const h = img.height * k
    c.drawImage(img, cx - w / 2, cy - h / 2, w, h)
  } else {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    write(
      passportInitials(card.name) || 'T27',
      cx,
      cy + 8,
      `600 112px ${sans}`,
      '#f8f8f8',
      r * 2
    )
    c.textAlign = 'left'
    c.textBaseline = 'alphabetic'
  }
  c.restore()
  c.strokeStyle = '#f8f8f8'
  c.lineWidth = 3
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.stroke()

  // The code, light on the card's own black. Its quiet zone is empty card.
  let right = width - pad
  if (card.link) {
    const code = qrDrawing(qrModules(card.link))
    const cell = Math.floor(312 / code.size)
    const size = cell * code.size
    right -= size + QUIET_ZONE * cell
    c.save()
    c.translate(width - pad - size, cy - size / 2)
    c.scale(cell, cell)
    c.fillStyle = '#f8f8f8'
    c.fill(new Path2D(code.dots))
    c.fill(new Path2D(code.eyes), 'evenodd')
    c.restore()
  }

  // The name: as large as two lines allow, broken between words.
  const left = 548
  const room = right - left
  let size = 92
  let names = [card.name]
  for (; size > 44; size -= 2) {
    c.font = `700 ${size}px ${sans}`
    c.letterSpacing = `${-0.03 * size}px`
    names = []
    for (const word of card.name.split(/\s+/)) {
      const longer = names.length ? `${names[names.length - 1]} ${word}` : word
      if (names.length && c.measureText(longer).width <= room)
        names[names.length - 1] = longer
      else names.push(word)
    }
    if (
      names.length <= 2 &&
      names.every(line => c.measureText(line).width <= room)
    )
      break
  }
  names = names.length > 2 ? [names[0], names.slice(1).join(' ')] : names
  const step = size * 1.08
  const under = card.username ? 56 : 0
  let y = cy - (names.length * step + under) / 2 + size * 0.84
  for (const line of names) {
    write(line, left, y, `700 ${size}px ${sans}`, '#fff', room)
    y += step
  }
  c.letterSpacing = '0px'
  if (card.username)
    write(
      `@${card.username}`,
      left,
      y - size * 0.84 + 44,
      `400 36px ${sans}`,
      '#a6a6a6',
      room
    )

  // The facts, on one line across the card.
  const cells = card.rows.map(([label, value], i) => {
    const font = `500 38px ${i ? sans : mono}`
    c.font = font
    const wide = c.measureText(value).width
    c.font = `400 25px ${sans}`
    return { label, value, font, w: Math.max(wide, c.measureText(label).width) }
  })
  const air =
    (width - pad * 2 - cells.reduce((sum, x) => sum + x.w, 0)) /
    Math.max(1, cells.length - 1)
  let x = pad
  for (const cell of cells) {
    write(cell.label, x, 700, `400 25px ${sans}`, '#a6a6a6', width)
    write(cell.value, x, 748, cell.font, '#f8f8f8', width)
    x += cell.w + air
  }

  c.save()
  c.translate(26, 798)
  c.strokeStyle = '#6a6a6a'
  c.lineWidth = 1.4
  for (const d of braid(card.number, width - 52, 26)) c.stroke(new Path2D(d))
  c.restore()

  const lines = passportMachineLines({
    number: card.number,
    name: card.name || card.username || '',
    issuedAt: card.issuedAt,
  })
  // Spread to both margins, as on a real document.
  c.font = `400 42px ${mono}`
  const glyph = c.measureText('<').width
  c.letterSpacing = `${(width - pad * 2 - glyph * 32) / 31}px`
  lines.forEach((line, i) =>
    write(line, pad, 886 + i * 60, `400 42px ${mono}`, '#a6a6a6', width)
  )
  c.letterSpacing = '0px'

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))))
  )
}
