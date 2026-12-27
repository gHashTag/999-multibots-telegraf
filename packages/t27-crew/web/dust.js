// Star dust, the same grains as in lib/inviteStory.ts: the seed, the sizes and the light are its own. New here: a word
// of a heading is made of grains, and the grains of one word fly into the next.
export const seeded = text => {
  let h = 2166136261
  for (const x of text) h = Math.imul(h ^ x.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
}
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const fit = c => {
  const d = Math.min(devicePixelRatio || 1, 2),
    w = c.clientWidth,
    h = c.clientHeight
  c.width = w * d
  c.height = h * d
  const x = c.getContext('2d')
  x.scale(d, d)
  return { x, w, h }
}
const tone = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--kit-metal')

export function sky(canvas, count) {
  const draw = () => {
    const { x: c, w, h } = fit(canvas),
      next = seeded('t27-crew')
    c.fillStyle = tone()
    for (let i = 0; i < count; i++) {
      const at = next(),
        off = (next() + next() + next() - 1.5) * w * 0.62,
        r = 0.35 + next() ** 6 * 1.6
      c.globalAlpha = (0.2 + next() * 0.7) * 0.32
      c.beginPath()
      c.arc(w * (0.12 + 0.76 * at) + off, h * at, r, 0, 7)
      c.fill()
    }
  }
  draw()
  addEventListener('resize', draw)
}

export function dustWord(canvas, count) {
  let grains = [],
    from = 0,
    word = '',
    frame = 0
  const points = (text, w, h) => {
    const b = document.createElement('canvas')
    b.width = w * 2
    b.height = h * 2
    const c = b.getContext('2d', { willReadFrequently: true })
    c.font = `600 ${h * 1.5}px Outfit, system-ui, sans-serif`
    c.textBaseline = 'middle'
    c.fillText(text, 2, h * 1.04)
    const px = c.getImageData(0, 0, b.width, b.height).data,
      all = []
    for (let y = 0; y < b.height; y += 2)
      for (let x = 0; x < b.width; x += 2)
        if (px[(y * b.width + x) * 4 + 3] > 128) all.push([x / 2, y / 2])
    const next = seeded(text)
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    return all
  }
  const paint = now => {
    const { x: c, w, h } = canvas.kit,
      p = calm.matches ? 1 : Math.min(1, (now - from) / 900)
    c.clearRect(0, 0, w, h)
    c.fillStyle = tone()
    for (const g of grains) {
      const k = Math.min(1, Math.max(0, p * 1.5 - g.late * 0.5)),
        e = 1 - (1 - k) ** 3,
        bow = Math.sin(e * Math.PI) * g.bow
      g.x = g.ax + (g.bx - g.ax) * e
      g.y = g.ay + (g.by - g.ay) * e + bow
      c.globalAlpha = g.light
      c.beginPath()
      c.arc(g.x, g.y, g.r, 0, 7)
      c.fill()
    }
    if (p < 1) frame = requestAnimationFrame(paint)
  }
  const show = text => {
    word = text
    cancelAnimationFrame(frame)
    canvas.kit = fit(canvas)
    const { w, h } = canvas.kit,
      to = points(text, w, h),
      next = seeded(`${text}.`),
      n = Math.min(count, to.length),
      old = grains
    grains = Array.from({ length: n }, (_, i) => {
      const o = old[i % (old.length || 1)]
      return {
        ax: o?.x ?? next() * w,
        ay: o?.y ?? next() * h,
        bx: to[i][0],
        by: to[i][1],
        late: next(),
        bow: (next() - 0.5) * 30,
        r: 0.45 + next() ** 6 * 0.9,
        light: 0.55 + next() * 0.45,
      }
    })
    from = performance.now()
    paint(from)
  }
  addEventListener('resize', () => word && show(word))
  return show
}
