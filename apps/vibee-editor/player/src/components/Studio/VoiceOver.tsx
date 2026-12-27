/**
 * MY VOICE OVER THIS FILM. The first press asks for the consent in plain
 * words; it is written with its date and stands in the passport, where it can
 * be taken back. Without it the server speaks nothing.
 */
import { useCallback, useEffect, useState } from 'react'
import { KitButton, KitLink } from '@/components/Kit/controls'
import type { ApiError } from '@/lib/apiFetch'
import { saveUrl } from '@/lib/saveFile'
import type { Lang } from '@/lib/studio'
import {
  askVoice,
  filmOf,
  keepFilm,
  seeVoice,
  voiceConsent,
  type VoiceView,
} from '@/lib/voiceOver'
import type { Said } from '../../../../packages/vibee-atoms/src/voice-over'
import { voiceCopy } from './voiceCopy'

const AGAIN_MS = 5000 // t27-plumbing: how often the state of a long work is asked

export function VoiceOver({
  card,
  name,
  slides,
  lang,
  shoot,
}: {
  card: string
  name: string
  slides: readonly Said[]
  lang: Lang
  /** Films the card; null when it was stopped. */
  shoot: () => Promise<Blob | null>
}) {
  const c = voiceCopy(lang)
  const [view, setView] = useState<VoiceView | null>(null)
  const [film, setFilm] = useState(() => filmOf(card))
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [away, setAway] = useState(false)

  const look = useCallback(
    () =>
      seeVoice().then(
        v => {
          setView(v)
          setAway(false)
        },
        // Nobody is signed in: there is nothing to offer. Anything else is said.
        e => setAway(![401, 403].includes((e as ApiError)?.status ?? 0))
      ),
    []
  )
  useEffect(() => {
    void look()
  }, [look])
  const work = view?.work && view.work.video === film ? view.work : null
  const speaking = work?.state === 'speaking'
  useEffect(() => {
    if (!speaking) return
    const t = window.setInterval(() => void look(), AGAIN_MS)
    return () => window.clearInterval(t)
  }, [look, speaking])

  if (!view)
    return away ? (
      <div className="studio-row">
        <KitButton onClick={() => void look()}>{c.away}</KitButton>
      </div>
    ) : null
  if (!view.sample)
    return (
      <div className="studio-row">
        <KitLink to="/passport">{c.noSample}</KitLink>
      </div>
    )

  const start = async () => {
    setAsking(false)
    setError('')
    setBusy(true)
    try {
      const blob = await shoot()
      if (!blob) return
      const id = await askVoice(blob, `${name}.mp4`, slides, lang)
      keepFilm(card, id)
      setFilm(id)
      await look()
    } catch (e) {
      const code = (e as ApiError)?.code ?? ''
      setError(c.errors[code] ?? c.errors.other)
    } finally {
      setBusy(false)
    }
  }
  const agree = async () => {
    try {
      setView(await voiceConsent(true))
      await start()
    } catch {
      setError(c.errors.other)
    }
  }
  const save = (url: string) => saveUrl(url, `${name}-voice.mp4`)

  if (work?.state === 'ready' && work.url)
    return (
      <div className="studio-voice" data-testid="voiced">
        <video src={work.url} controls playsInline preload="metadata" />
        <div className="studio-row">
          <KitButton role="primary" onClick={() => save(work.url ?? '')}>
            {c.save}
          </KitButton>
          <KitButton disabled={busy} onClick={() => void start()}>
            {c.again}
          </KitButton>
        </div>
      </div>
    )
  if (speaking)
    return (
      <p className="studio-wait" role="status">
        <i /> {c.speaking}
      </p>
    )
  if (asking)
    return (
      <div className="studio-voice">
        <p className="studio-note">{c.consent}</p>
        <div className="studio-row">
          <KitButton role="primary" onClick={() => void agree()}>
            {c.agree}
          </KitButton>
          <KitButton onClick={() => setAsking(false)}>{c.no}</KitButton>
        </div>
      </div>
    )
  const failed = work?.state === 'failed' ? c.errors[work.error ?? ''] : null
  return (
    <>
      {busy ? null : (
        <div className="studio-row">
          <KitButton
            onClick={() => (view.consent ? void start() : setAsking(true))}
          >
            {c.voice}
          </KitButton>
        </div>
      )}
      {error || work?.state === 'failed' ? (
        <p className="studio-note" role="status">
          {error || (failed ?? c.errors.other)}
        </p>
      ) : null}
    </>
  )
}
