import React from 'react'
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { z } from 'zod'
import { resolveMediaPath } from '../shared/mediaPath'
import { loadFont as loadUnbounded } from '@remotion/google-fonts/Unbounded'
import { loadFont as loadManrope } from '@remotion/google-fonts/Manrope'

/**
 * NoirReel — the canonical reel template of the Golden Foundry club.
 *
 * Two canon sources, both set by the owner on 2026-08-22:
 *
 *   1. FOOTAGE — strictly black-and-white noir from the reference photo:
 *      tuxedo trio, bow tie, classic black wayfarers, white pocket square.
 *      The only colour in frame is the gold triangular badge on the lapel.
 *      LipSync shots change at the edit seams (all tracks share one audio),
 *      and the reel OPENS on a large face.
 *   2. GRAPHICS — the design system of the t27.ai home page
 *      (apps/website/src/index.css): Unbounded for headings and Manrope for
 *      body, pure black #000, white text, muted #888, green accent #00FF88
 *      (sparingly), gold #FFD700 ONLY for the club name and CTA.
 *
 * What it is NOT: it is not SplitTalkingHead (neon, yellow Unbounded captions,
 *      split with b-rolls) and not TrinityBlogReel (baroque antique, cream/gold
 *      of covers #C9A24B). The third contour: club noir.
 */

// The RelaunchReel pair, as the owner asked: Unbounded is the display face and
// Manrope carries the body copy. Both are loaded with cyrillic, so RU text
// does not fall back to a random system font.
const { fontFamily: unbounded } = loadUnbounded('normal', {
  weights: ['400', '500', '700', '800', '900'],
  subsets: ['cyrillic', 'latin'],
})
const { fontFamily: manrope } = loadManrope('normal', {
  weights: ['300', '500', '700', '800'],
  subsets: ['cyrillic', 'latin'],
})
const displayFont = `${unbounded}, ${manrope}, sans-serif`
const bodyFont = `${manrope}, sans-serif`

// Токены главной t27.ai — не менять в отрыве от apps/website/src/index.css.
const BG = '#000000'
const TEXT = '#FFFFFF'
const MUTED = '#888888'
const ACCENT = '#00FF88'
const GOLDEN = '#FFD700'
const HAIRLINE = 'rgba(255,255,255,0.08)'

export const NoirReelSchema = z.object({
  /**
   * Мультиплановая ч/б липсинк-дорожка (склейка планов, общее аудио).
   *
   * AN EMPTY STRING IS NOT A VIDEO, AND THIS REEL IS THE VIDEO.
   *
   * `z.string()` accepted `''`, and `''` is exactly what the defaultProps in
   * Root.tsx carry, so a request that omitted the track passed every check
   * there was and then died inside Remotion with "No `src` was passed to
   * <OffthreadVideo>" -- minutes in, after the 202, after the charge.
   * Measured 2026-09-21 on render aee823b0-8780-4dec-8ba5-941be5a2645c.
   *
   * Refused at the door instead: a reel with no footage will not become one
   * with any setting, and finding that out before the render saves the minutes
   * and the tokens both.
   */
  lipSyncVideo: z
    .string()
    .min(1, { message: 'NoirReel без липсинк-дорожки — это не ролик' }),
  /** Пословные титры из whisperx; слово с "/" или "t27" красится золотом. */
  captions: z
    .array(
      z.object({
        text: z.string(),
        startMs: z.number(),
        endMs: z.number(),
      })
    )
    .default([]),
  /** Необязательные ч/б перебивки поверх липсинка (глушатся, grayscale). */
  cutaways: z
    .array(
      z.object({
        // Same OffthreadVideo, same crash: a cutaway with no source takes the
        // whole render down, not just its own seconds.
        src: z.string().min(1, { message: 'перебивка без src' }),
        startFrame: z.number(),
        durationFrames: z.number(),
      })
    )
    .default([]),
  music: z.string().optional(),
  musicVolume: z.number().default(0.07),
  /** Старт финальной карточки, мс; по умолчанию — конец последнего слова. */
  endCardStartMs: z.number().optional(),
  brand: z
    .object({
      masthead: z.string(),
      eyebrow: z.string(),
      name: z.string(),
      cta: z.string(),
      sub: z.string(),
    })
    .default({
      masthead: 'Trinity S³AI',
      eyebrow: 'Закрытый клуб · набор волнами',
      name: 'Золотая Литейная',
      cta: 't27.ai/foundry',
      sub: 'оплата в боте · @t27ai_bot',
    }),
})

type Props = z.infer<typeof NoirReelSchema>

/** Зерно плёнки поверх футажа: статичная пыль + лёгкое мерцание кадра. */
const Grain: React.FC = () => {
  const frame = useCurrentFrame()
  const { width, height } = useVideoConfig()
  const dots = React.useMemo(
    () =>
      Array.from({ length: 140 }, (_, i) => ({
        x: random(`nx${i}`) * width,
        y: random(`ny${i}`) * height,
        r: 0.6 + random(`nr${i}`) * 1.4,
        o: 0.03 + random(`no${i}`) * 0.06,
      })),
    [width, height]
  )
  const flicker = 0.97 + random(`fl${frame}`) * 0.03
  return (
    <AbsoluteFill style={{ opacity: flicker }}>
      {dots.map((d, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: d.x,
            top: d.y,
            width: d.r,
            height: d.r,
            borderRadius: '50%',
            background: TEXT,
            opacity: d.o,
          }}
        />
      ))}
    </AbsoluteFill>
  )
}

const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at center, transparent 46%, rgba(0,0,0,${strength}) 100%)`,
    }}
  />
)

/** Шапка как на главной: словомарка слева, метка клуба справа, волосяная линия. */
const Masthead: React.FC<{ masthead: string; label: string }> = ({
  masthead,
  label,
}) => {
  const frame = useCurrentFrame()
  const o = interpolate(frame, [8, 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        padding: '52px 64px 26px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        borderBottom: `1px solid ${HAIRLINE}`,
        opacity: o,
      }}
    >
      <div
        style={{
          fontFamily: displayFont,
          fontWeight: 700,
          fontSize: 38,
          letterSpacing: 10,
          color: TEXT,
        }}
      >
        {masthead}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: ACCENT,
          }}
        />
        <div
          style={{
            fontFamily: bodyFont,
            fontWeight: 500,
            fontSize: 24,
            letterSpacing: 6,
            color: MUTED,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </div>
      </div>
    </div>
  )
}

/** Пословные титры: Outfit 800, белый; слово-адрес — золотом. */
const Captions: React.FC<{ captions: Props['captions'] }> = ({ captions }) => {
  const frame = useCurrentFrame()
  const { fps, height } = useVideoConfig()
  const ms = (frame / fps) * 1000
  const word = captions.find(c => ms >= c.startMs && ms < c.endMs)
  if (!word) return null

  const isCta = /t27|\//i.test(word.text)
  const startFrame = Math.round((word.startMs / 1000) * fps)
  const pop = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 200, stiffness: 380 },
  })
  const scale = 0.92 + pop * 0.08

  return (
    <div
      style={{
        position: 'absolute',
        left: 40,
        right: 40,
        top: height * 0.66,
        textAlign: 'center',
        transform: `scale(${scale})`,
      }}
    >
      <span
        style={{
          fontFamily: displayFont,
          fontWeight: 800,
          fontSize: isCta ? 76 : 92,
          letterSpacing: 2,
          textTransform: 'uppercase',
          color: isCta ? GOLDEN : TEXT,
          textShadow: '0 2px 24px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)',
        }}
      >
        {word.text}
      </span>
    </div>
  )
}

const rise = (frame: number, delay: number) => {
  const t = interpolate(frame - delay, [0, 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  return { opacity: t, transform: `translateY(${(1 - t) * 18}px)` }
}

/** Финальная карточка — герой главной t27.ai: eyebrow, золотое имя, белая кнопка. */
const EndCard: React.FC<{ brand: Props['brand'] }> = ({ brand }) => {
  const frame = useCurrentFrame()
  const bgIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  return (
    <AbsoluteFill
      style={{
        background: `rgba(0,0,0,${bgIn})`,
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        gap: 34,
        padding: '0 72px',
        textAlign: 'center',
      }}
    >
      <div
        style={{ ...rise(frame, 6), width: 64, height: 3, background: ACCENT }}
      />
      <div
        style={{
          ...rise(frame, 10),
          fontFamily: bodyFont,
          fontWeight: 500,
          fontSize: 28,
          letterSpacing: 9,
          textTransform: 'uppercase',
          color: MUTED,
        }}
      >
        {brand.eyebrow}
      </div>
      <div
        style={{
          ...rise(frame, 16),
          fontFamily: displayFont,
          fontWeight: 800,
          fontSize: 100,
          lineHeight: 1.06,
          color: GOLDEN,
        }}
      >
        {brand.name}
      </div>
      <div
        style={{
          ...rise(frame, 24),
          fontFamily: displayFont,
          fontWeight: 700,
          fontSize: 42,
          color: BG,
          background: TEXT,
          borderRadius: 999,
          padding: '26px 58px',
          marginTop: 10,
        }}
      >
        {brand.cta}
      </div>
      <div
        style={{
          ...rise(frame, 32),
          fontFamily: bodyFont,
          fontWeight: 300,
          fontSize: 26,
          letterSpacing: 2,
          color: MUTED,
        }}
      >
        {brand.sub}
      </div>
    </AbsoluteFill>
  )
}

export const NoirReel: React.FC<Props> = props => {
  const { fps, durationInFrames } = useVideoConfig()
  const lastWordEnd = props.captions.length
    ? Math.max(...props.captions.map(c => c.endMs))
    : 0
  // No last word does NOT mean "card now": a reel with no captions is a reel
  // that still opens on the face. The card waits for the closing seconds then.
  const endCardStartMs =
    props.endCardStartMs ??
    (lastWordEnd
      ? lastWordEnd + 200
      : Math.max(0, ((durationInFrames - 90) / fps) * 1000))
  const endCardStart = Math.round((endCardStartMs / 1000) * fps)
  const endCardFrames = Math.max(0, durationInFrames - endCardStart)

  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      {/* Футаж уже ч/б — grayscale здесь не ставим, он убил бы золотой значок */}
      <OffthreadVideo
        src={resolveMediaPath(props.lipSyncVideo)}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />

      {props.cutaways.map((c, i) => (
        <Sequence
          key={i}
          from={c.startFrame}
          durationInFrames={c.durationFrames}
          name={`Cutaway ${i}`}
        >
          <OffthreadVideo
            src={resolveMediaPath(c.src)}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'grayscale(1) contrast(1.1)',
            }}
          />
        </Sequence>
      ))}

      <Vignette />
      <Grain />
      <Masthead masthead={props.brand.masthead} label={props.brand.name} />
      <Captions captions={props.captions} />

      {endCardFrames > 0 ? (
        <Sequence
          from={endCardStart}
          durationInFrames={endCardFrames}
          name="End card"
        >
          <EndCard brand={props.brand} />
        </Sequence>
      ) : null}

      {props.music ? (
        <Audio src={resolveMediaPath(props.music)} volume={props.musicVolume} />
      ) : null}
    </AbsoluteFill>
  )
}
