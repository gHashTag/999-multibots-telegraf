import React from 'react'
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Outfit'
import { z } from 'zod'

// This remotion version's loadFont takes no options; Cyrillic falls back to
// the system stack on the render host (the deck fonts ship as files). The
// call lives inside the component so importing this module on a node test
// runner (no `document`) stays side-effect free.

/**
 * STAR-DUST PRESENTATION REEL — the deck language in video.
 *
 * Same law as kit/deck: black ground, grey dust, white accents; the 27-petal
 * mark on the cover; every slide bakes its plate from a star-dust cloud:
 * cloud (arms + twist) -> gather (homes on the plate geometry) -> settle
 * (line art + labels). No photos, no gradients — particles only.
 */

export const StarDustReelSchema = z.object({
  lang: z.enum(['ru', 'en']).default('ru'),
  /** The only headline — cover, white-on-black. */
  title: z.string(),
  subtitle: z.string(),
  dateline: z.string(),
  url: z.string(),
  year: z.string(),
  /** The 27-petal mark as inline SVG (from the deck spec). */
  markSvg: z.string().default(''),
  slides: z
    .array(
      z.object({
        h: z.string(),
        t: z.string(),
        /** Inline plate SVG using var(--dust)/var(--accent) — deck plates. */
        plateSvg: z.string(),
        /** Plate viewBox box [x0,y0,x1,y1] in plate units. */
        bbox: z.array(z.number()).length(4),
        labels: z
          .array(
            z.object({
              text: z.string(),
              x: z.number(),
              y: z.number(),
              size: z.number(),
            })
          )
          .default([]),
      })
    )
    .min(1)
    .max(20),
  /** Deck cloud knobs (dust_ui_kit contract). */
  cloudArms: z.number().min(1).max(8).default(3),
  cloudTwist: z.number().min(1).max(6).default(3.12),
  cloudFill: z.number().min(0.5).max(4).default(1.42),
  particles: z.number().int().min(500).max(12000).default(4200),
})

type Props = z.infer<typeof StarDustReelSchema>

export const GROUND = '#000000'
export const DUST = '#b0b0b0'
export const ACCENT = '#f8f8f8'
export const FAINT = '#555555'

const COVER_F = 90
const OUTRO_F = 40

/** mulberry32 — deterministic grain and seeds. */
export const rng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const smootherstep = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/**
 * Homes on the plate geometry: sample every rect perimeter and every
 * M/L segment of the plate path. Deck plates are line art in the plate
 * viewBox; the video samples the same strokes the dust bakes in the deck.
 */
export const plateHomes = (
  plateSvg: string,
  n: number
): Array<[number, number]> => {
  const pts: Array<[number, number]> = []
  const rects = plateSvg.matchAll(
    /<rect[^>]*\bx="([\d.]+)"[^>]*\by="([\d.]+)"[^>]*\bwidth="([\d.]+)"[^>]*\bheight="([\d.]+)"/g
  )
  for (const m of rects) {
    const x = +m[1],
      y = +m[2],
      w = +m[3],
      h = +m[4]
    const per = 2 * (w + h)
    const k = Math.max(4, Math.round(per / 6))
    for (let i = 0; i < k; i++) {
      const d = (i / k) * per
      pts.push(
        d < w
          ? [x + d, y]
          : d < w + h
            ? [x + w, y + (d - w)]
            : d < 2 * w + h
              ? [x + w - (d - w - h), y + h]
              : [x, y + h - (d - 2 * w - h)]
      )
    }
  }
  const segs = plateSvg.matchAll(
    /M\s*([\d.]+)\s+([\d.]+)((?:L\s*[\d.]+\s+[\d.]+)+)/g
  )
  for (const m of segs) {
    const tokens =
      m[0].replace(/M\s*[\d.]+\s+[\d.]+/, '').match(/[\d.]+/g) || []
    const chain: Array<[number, number]> = [[+m[1], +m[2]]]
    for (let i = 0; i + 1 < tokens.length; i += 2)
      chain.push([+tokens[i], +tokens[i + 1]])
    for (let i = 0; i + 1 < chain.length; i++) {
      const [x0, y0] = chain[i],
        [x1, y1] = chain[i + 1]
      const len = Math.hypot(x1 - x0, y1 - y0)
      const k = Math.max(3, Math.round(len / 6))
      for (let j = 0; j < k; j++) {
        const f = j / k
        pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f])
      }
    }
  }
  return pts
}

/** Cloud seeding in deck style: exponential disc, serial arms, twist. */
export const cloudSeeds = (
  n: number,
  arms: number,
  twist: number,
  fill: number,
  seed: number
) => {
  const rand = rng(seed)
  const out: Array<[number, number]> = []
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(rand()) * fill
    const arm = i % arms
    const theta = (arm / arms) * Math.PI * 2 + r * twist
    out.push([r * Math.cos(theta), r * Math.sin(theta)])
  }
  return out
}

/** Assign homes: deck pairs by (y, x) sort so grains fly along serial rows. */
export const assignHomes = (
  seeds: Array<[number, number]>,
  homes: Array<[number, number]>
): Array<[number, number]> => {
  if (!homes.length) return seeds.map(() => [0, 0])
  const order = [...homes.keys()].sort((a, b) =>
    Math.round(homes[a][1] / 10) !== Math.round(homes[b][1] / 10)
      ? Math.round(homes[a][1] / 10) - Math.round(homes[b][1] / 10)
      : homes[a][0] - homes[b][0]
  )
  return seeds.map((_, i) => homes[order[i % order.length]])
}

/** Deck fragments are inner markup; Chrome needs a root svg with a viewBox. */
export const wrapSvg = (inner: string, vb: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
  vb +
  '">' +
  inner +
  '</svg>'

export const plateDataUrl = (svg: string, vb = '0 0 1600 700') =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    wrapSvg(svg, vb)
      .replace(/var\(--dust\)/g, DUST)
      .replace(/var\(--accent\)/g, ACCENT)
  )

const wrap = (text: string, max: number): string[] => {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max) {
      lines.push(line.trim())
      line = w
    } else line = (line + ' ' + w).trim()
  }
  if (line) lines.push(line)
  return lines
}

export const StarDustReel: React.FC<Props> = raw => {
  const p = StarDustReelSchema.parse(raw)
  const { fontFamily } = loadFont()
  const frame = useCurrentFrame()
  const { width, height } = useVideoConfig()

  const perSlide = Math.floor((900 - COVER_F - OUTRO_F) / p.slides.length)
  const coverEnd = COVER_F
  const slidesEnd = coverEnd + perSlide * p.slides.length

  // grain
  const rand = rng(frame + 7)
  const speckles: Array<[number, number, number]> = []
  for (let i = 0; i < 700; i++)
    speckles.push([rand() * width, rand() * height, rand()])

  const grain = (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', opacity: 0.5 }}
    >
      {speckles.map(([x, y, v], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={2}
          height={2}
          fill={v > 0.5 ? '#ffffff' : '#000000'}
          opacity={0.045}
        />
      ))}
    </svg>
  )

  const mark = p.markSvg ? (
    <Img
      width={430}
      height={430}
      style={{ display: 'block' }}
      data-plate="mark"
      src={plateDataUrl(p.markSvg, '0 0 640 640')}
    />
  ) : null

  const labelSize = (s: number, scale: number) =>
    Math.max(20, Math.round(s * scale))

  return (
    <AbsoluteFill style={{ background: GROUND, fontFamily }}>
      {frame < coverEnd && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            padding: 60,
          }}
        >
          <div style={{ opacity: smootherstep(frame / 40) }}>{mark}</div>
          <h1
            style={{
              color: ACCENT,
              fontSize: 84,
              margin: '36px 0 0',
              textAlign: 'center',
              maxWidth: 1500,
              lineHeight: 1.15,
            }}
          >
            {p.title}
          </h1>
          <p
            style={{
              color: DUST,
              fontSize: 40,
              margin: '26px 0 0',
              textAlign: 'center',
              maxWidth: 1400,
            }}
          >
            {p.subtitle}
          </p>
          <p style={{ color: FAINT, fontSize: 28, margin: '34px 0 0' }}>
            {p.dateline}
          </p>
        </AbsoluteFill>
      )}

      {frame >= coverEnd &&
        frame < slidesEnd &&
        p.slides.map((s, i) => {
          const start = coverEnd + i * perSlide
          if (frame < start || frame >= start + perSlide) return null
          const f = frame - start
          const cloudF = Math.round(perSlide * 0.28)
          const gatherF = Math.round(perSlide * 0.44)
          const t = smootherstep((f - cloudF) / gatherF)
          const seeds = cloudSeeds(
            p.particles,
            p.cloudArms,
            p.cloudTwist,
            p.cloudFill,
            i * 101 + 5
          )
          const homes = assignHomes(seeds, plateHomes(s.plateSvg, p.particles))
          const [x0, y0, x1, y1] = s.bbox
          const pw = x1 - x0,
            ph = y1 - y0
          const scale = Math.min((width * 0.62) / pw, (height * 0.58) / ph)
          const ox = (width - pw * scale) / 2
          const oy = (height - ph * scale) / 2 - 40
          const drift = f * 0.00068
          return (
            <AbsoluteFill key={i}>
              <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
              >
                {t < 1 &&
                  seeds.map(([cx, cy], k) => {
                    const [hx, hy] = homes[k]
                    const px =
                      (cx * Math.cos(drift) - cy * Math.sin(drift)) *
                        (pw * 0.42) +
                      width / 2
                    const py =
                      (cx * Math.sin(drift) + cy * Math.cos(drift)) *
                        (pw * 0.42) +
                      height / 2
                    const gx = ox + (hx - x0) * scale
                    const gy = oy + (hy - y0) * scale
                    const x = px + (gx - px) * t
                    const y = py + (gy - py) * t
                    return (
                      <circle
                        key={k}
                        cx={x}
                        cy={y}
                        r={1.7}
                        fill={ACCENT}
                        opacity={0.35 + 0.65 * t}
                      />
                    )
                  })}
              </svg>
              <div
                style={{
                  position: 'absolute',
                  left: ox,
                  top: oy,
                  width: pw * scale,
                  height: ph * scale,
                  opacity: t * t,
                }}
              >
                <Img
                  width={pw * scale}
                  height={ph * scale}
                  src={plateDataUrl(s.plateSvg)}
                />
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: ox + pw * scale * 0.02,
                  top: oy + ph * scale * 0.02,
                  width: pw * scale * 0.96,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: -96,
                    color: ACCENT,
                    fontSize: 54,
                    fontWeight: 700,
                    opacity: smootherstep((f - cloudF - gatherF * 0.5) / 30),
                  }}
                >
                  {s.h}
                </div>
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: (width - 1500) / 2,
                  top: oy + ph * scale + 42,
                  width: 1500,
                  opacity: smootherstep((f - cloudF - gatherF * 0.4) / 34),
                }}
              >
                {wrap(s.t, 120).map((line, li) => (
                  <div
                    key={li}
                    style={{ color: DUST, fontSize: 30, lineHeight: 1.45 }}
                  >
                    {line}
                  </div>
                ))}
              </div>
              <svg
                width={width}
                height={height}
                style={{ position: 'absolute' }}
              >
                {s.labels.map((l, li) => (
                  <text
                    key={li}
                    x={ox + (l.x - x0) * scale}
                    y={oy + (l.y - y0) * scale}
                    fill={ACCENT}
                    opacity={t * t}
                    fontSize={labelSize(l.size, scale)}
                    fontFamily={fontFamily}
                    fontWeight={600}
                  >
                    {l.text}
                  </text>
                ))}
              </svg>
            </AbsoluteFill>
          )
        })}

      {frame >= slidesEnd && (
        <AbsoluteFill
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <div style={{ opacity: smootherstep((frame - slidesEnd) / 24) }}>
            {mark}
            <p
              style={{
                color: ACCENT,
                fontSize: 60,
                textAlign: 'center',
                margin: '30px 0 0',
              }}
            >
              {p.url}
            </p>
            <p
              style={{
                color: FAINT,
                fontSize: 30,
                textAlign: 'center',
                margin: '18px 0 0',
              }}
            >
              {p.lang === 'ru'
                ? 'производство = генерация + рендер + публикация'
                : 'production = generation + render + publication'}{' '}
              · {p.year}
            </p>
          </div>
        </AbsoluteFill>
      )}

      {grain}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)',
        }}
      />
    </AbsoluteFill>
  )
}
