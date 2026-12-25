/**
 * The passport card as a PNG, drawn on a canvas: the same facts as the card on
 * the screen, at a size that survives being posted.
 */
import { qrModules } from '@/components/Profile/qrMatrix'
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

const width = 1200
const height = 756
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
  c.strokeStyle = '#333'
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(24, 24, width - 48, height - 48, 28)
  c.stroke()

  // The photo, cropped to a circle; the monogram when there is none.
  const r = 150
  const cx = 72 + r
  const cy = 96 + r
  c.save()
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.clip()
  c.fillStyle = '#1a1a1a'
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
      cy + 6,
      `700 96px ${sans}`,
      '#f8f8f8',
      r * 2
    )
    c.textAlign = 'left'
    c.textBaseline = 'alphabetic'
  }
  c.restore()
  c.strokeStyle = '#f8f8f8'
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.stroke()

  const left = 430
  const room = (card.link ? 910 : width - 72) - left
  write(card.title, left, 124, `500 24px ${mono}`, '#a6a6a6', room)
  // A long name gets smaller letters first, and an ellipsis only after that.
  let size = 56
  do c.font = `700 ${size}px ${sans}`
  while (c.measureText(card.name).width > room && (size -= 2) > 34)
  write(card.name, left, 190, `700 ${size}px ${sans}`, '#fff', room)
  if (card.username)
    write(`@${card.username}`, left, 238, `400 30px ${sans}`, '#a6a6a6', room)
  card.rows.forEach(([label, value], i) => {
    const y = 312 + i * 84
    write(label, left, y, `400 22px ${sans}`, '#a6a6a6', room)
    write(value, left, y + 38, `500 32px ${i ? sans : mono}`, '#f8f8f8', room)
  })

  if (card.link) {
    const grid = qrModules(card.link)
    const cell = Math.floor(208 / (grid.length + 8))
    const size = cell * (grid.length + 8)
    const x = width - 72 - size
    c.fillStyle = '#fff'
    c.fillRect(x, 96, size, size)
    c.fillStyle = '#000'
    grid.forEach((row, gy) =>
      row.forEach((dark, gx) => {
        if (dark)
          c.fillRect(x + (gx + 4) * cell, 96 + (gy + 4) * cell, cell, cell)
      })
    )
  }

  c.strokeStyle = '#333'
  c.beginPath()
  c.moveTo(24, 590)
  c.lineTo(width - 24, 590)
  c.stroke()
  passportMachineLines({
    number: card.number,
    name: card.name || card.username || '',
    issuedAt: card.issuedAt,
  }).forEach((line, i) =>
    write(line, 72, 644 + i * 46, `400 36px ${mono}`, '#a6a6a6', width - 144)
  )

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))))
  )
}
