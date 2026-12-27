import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Language } from '@/hooks/useLanguage'
import { WAVE_BARS } from '../../../../packages/vibee-atoms/src/spec/digital-passport.gen'
import { passportCopy } from './copy'
import { KitButton, KitRange } from '@/components/Kit/controls'

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Peak per bar, 0..1, and the length. Recorded files often carry no length. */
async function measure(blob: Blob) {
  const ctx = new AudioContext()
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer())
    const data = audio.getChannelData(0)
    const step = Math.max(1, Math.floor(data.length / WAVE_BARS))
    const bars = Array.from({ length: WAVE_BARS }, (_, i) => {
      let peak = 0
      for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 8)
        peak = Math.max(peak, Math.abs(data[j]))
      return peak
    })
    const top = Math.max(...bars) || 1
    return { seconds: audio.duration, bars: bars.map(b => b / top) }
  } finally {
    void ctx.close()
  }
}

const flat = Array.from({ length: WAVE_BARS }, () => 0.2)

/** Play, pause, seek. The wave is drawn once from the sound and stays still. */
export function VoicePlayer(p: { lang: Language; blob: Blob }) {
  const t = passportCopy(p.lang)
  const audio = useRef<HTMLAudioElement>(null)
  const [src, setSrc] = useState<string>()
  const [playing, setPlaying] = useState(false)
  const [now, setNow] = useState(0)
  const [sound, setSound] = useState({ seconds: 0, bars: flat })

  useEffect(() => {
    let alive = true
    const url = URL.createObjectURL(p.blob)
    void Promise.resolve().then(() => alive && setSrc(url))
    measure(p.blob).then(
      s => alive && setSound(s),
      // An undecodable file may still play: a flat line, the element's length.
      () => undefined
    )
    return () => {
      alive = false
      URL.revokeObjectURL(url)
    }
  }, [p.blob])

  const done = sound.seconds ? now / sound.seconds : 0

  return (
    <div className="pass-player" role="group" aria-label={t.sample}>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setNow(0)}
        onTimeUpdate={e => setNow(e.currentTarget.currentTime)}
        onLoadedMetadata={e => {
          const seconds = e.currentTarget.duration
          if (Number.isFinite(seconds))
            setSound(s => (s.seconds ? s : { ...s, seconds }))
        }}
      />
      <KitButton
        role="round"
        own
        className="pass-player__play"
        aria-label={playing ? t.pause : t.play}
        onClick={() =>
          playing ? audio.current?.pause() : void audio.current?.play()
        }
      >
        {playing ? (
          <Pause size={20} aria-hidden="true" />
        ) : (
          <Play size={20} aria-hidden="true" />
        )}
      </KitButton>
      <div className="pass-player__wave">
        <svg
          viewBox={`0 0 ${WAVE_BARS * 4} 40`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {sound.bars.map((b, i) => {
            const h = Math.max(2, b * 36)
            return (
              <rect
                key={i}
                x={i * 4 + 1}
                y={20 - h / 2}
                width={2}
                height={h}
                fill={i / WAVE_BARS < done ? '#f8f8f8' : '#777'}
              />
            )
          })}
        </svg>
        <KitRange
          own
          aria-label={t.seek}
          aria-valuetext={`${clock(now)} / ${clock(sound.seconds)}`}
          min={0}
          max={sound.seconds || 1}
          step={0.1}
          value={now}
          disabled={!sound.seconds}
          onChange={e => {
            const at = Number(e.target.value)
            setNow(at)
            if (audio.current) audio.current.currentTime = at
          }}
        />
      </div>
      <span className="pass-mono pass-player__time">
        {clock(playing || now ? now : sound.seconds)}
      </span>
    </div>
  )
}
