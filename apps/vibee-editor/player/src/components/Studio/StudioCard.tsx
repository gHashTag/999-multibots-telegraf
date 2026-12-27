/**
 * A PRESENTATION OR A REEL IN THE TALK: the player of star particles (the
 * vendored public/kit/deck/deck.html), what can be done with it, and the
 * making of its files. The slide is laid out at the size it is saved in and
 * only shown smaller. Films and pictures are taken by a second, unseen frame
 * of the same page, on this device; nothing is sent to a server for it.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { KitButton, KitCard, KitChips } from '@/components/Kit/controls'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import { ChatAssets } from '@/components/Chat/ChatAssets'
import { CREW_LIST } from '../../../../packages/vibee-atoms/src/chat-studio'
import { PLAYER, board, filmDeck } from '@/lib/film'
import { needsPress, saveFile } from '@/lib/saveFile'
import { isTelegram, openTelegramLink } from '@/lib/telegram'
import { studioWords, type Lang, type StudioItem } from '@/lib/studio'
import { SIZES } from '@/vendor/t27-chat/lib/homeChat.gen'
import { zip } from '@/vendor/t27-chat/lib/zip'
import { studioCopy } from './copy'
import { VoiceOver } from './VoiceOver'

type Size = (typeof SIZES)[number]
const plain = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 't27'

const sizeText = (n: number) => String(Math.max(1, Math.round(n / 1048576)))

export function StudioCard({
  item,
  lang,
  live,
  onSize,
  onAgain,
}: {
  item: StudioItem
  lang: Lang
  /** Only the newest card runs the engine; the others wait for a press. */
  live: boolean
  onSize: (id: string) => void
  onAgain: () => void
}) {
  const c = studioCopy(lang)
  const w = studioWords(lang)
  const { deck, code } = item
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const stop = useRef<(() => void) | null>(null)
  const [woken, setWoken] = useState(false)
  const [at, setAt] = useState(0)
  const [note, setNote] = useState('')
  const [more, setMore] = useState(false)
  const [room, setRoom] = useState({ w: 640, h: 360 })
  const [job, setJob] = useState<{ what: string; done: number } | null>(null)

  const size = SIZES.find(s => s.id === deck?.size) ?? SIZES[0]
  const b = board(size)
  const fit = Math.min(room.w / b.w, room.h / b.h)

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return
      if (e.data?.type === 't27-deck:at') setAt(Number(e.data.i) || 0)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])
  /*
   * The address of the frame belongs to the deck and its size, never to the
   * slide on show: a new address reloads the player, and the particles would
   * jump to the next slide instead of flying into it (owner, 2026-12-26).
   */
  const address = `${PLAYER}?size=${size.w}x${size.h}#${code}`
  const [opened, setOpened] = useState({ address, at: 0 })
  // New pictures or a new size: the player opens again on the slide on show.
  if (opened.address !== address) setOpened({ address, at })
  const src = opened.at ? `${opened.address}~${opened.at + 1}` : opened.address
  const shown = Boolean(deck && code)
  useEffect(() => {
    const el = stage.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight)
        setRoom({ w: el.clientWidth, h: el.clientHeight })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [shown])
  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(''), 9000)
    return () => window.clearTimeout(t)
  }, [note])
  useEffect(() => () => stop.current?.(), [])

  const shoot = useCallback(
    (s: Size, kind: 'video' | 'images', tell: (p: number) => void) =>
      filmDeck(code ?? '', s, kind, tell, end => (stop.current = end)),
    [code]
  )

  const count = deck?.slides.length ?? 0
  const running = live || woken
  /** The file that is ready: it stays until another one is made. */
  const [made, setMade] = useState<{ name: string; blob: Blob } | null>(null)
  const [handing, setHanding] = useState(false)
  const go = useCallback(
    (i: number) =>
      frame.current?.contentWindow?.postMessage(
        { type: 't27-deck:go', i: Math.min(count - 1, Math.max(0, i)) },
        '*'
      ),
    [count]
  )
  /** It shows itself once, slide by slide, until a hand takes the buttons. */
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (!running || own || job || !count || at >= count - 1) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setTimeout(() => go(at + 1), at ? 4200 : 6500)
    return () => window.clearTimeout(t)
  }, [at, count, go, job, own, running])

  if (item.kind === 'talk')
    return (
      <div className="message agent" data-testid="crew-answer">
        <span className="studio-who">
          <CrewIcon id={item.crew ?? 'hermes'} size={16} />
          {CREW_LIST.find(m => m.id === item.crew)?.name}
        </span>
        {item.text ? (
          <div className="message-content">
            <ChatAssets text={item.text} />
          </div>
        ) : null}
        {item.step !== undefined ? (
          <p className="studio-wait" role="status">
            <i /> {w.thinking}
          </p>
        ) : null}
        {item.note ? <p className="studio-note">{c.silent}</p> : null}
        {item.retry ? <KitButton onClick={onAgain}>{c.retry}</KitButton> : null}
      </div>
    )

  if (!deck || !code)
    return (
      <KitCard className="studio-card" data-testid="studio-card">
        {item.step !== undefined ? (
          <p className="studio-wait" role="status">
            <i /> {item.step === 0 ? c.plan : c.build}
          </p>
        ) : null}
        {item.note ? <p className="studio-note">{item.note}</p> : null}
        {item.retry ? <KitButton onClick={onAgain}>{c.retry}</KitButton> : null}
      </KitCard>
    )

  const name = plain(deck.slides[0].t)
  const turn = (i: number) => {
    setOwn(true)
    go(i)
  }

  const take = async (kind: 'video' | 'images') => {
    const what = kind === 'video' ? w.filming : w.shooting
    setNote('')
    setMade(null)
    setJob({ what, done: 0 })
    const r = await shoot(size, kind, done => setJob({ what, done }))
    setJob(null)
    if (!r.files) {
      if (r.error) setNote(r.error === 'codec' ? w.noVideo : r.error)
      return
    }
    const tag = `${name}-${size.w}x${size.h}`
    const files = r.files.map(f => ({ name: `${tag}${f.name}`, blob: f.blob }))
    try {
      const one =
        files.length === 1
          ? files[0]
          : { name: `${tag}.zip`, blob: await zip(files) }
      setMade(one)
      if (!needsPress()) await saveFile(one.blob, one.name)
    } catch (error) {
      // Extract specific error information
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      // Check for specific error reasons and use appropriate language message
      if (errorMessage.includes('quota')) {
        setNote(c.notSavedQuota)
      } else if (errorMessage.includes('disk')) {
        setNote(c.notSavedDisk)
      } else if (errorMessage.includes('401')) {
        setNote(c.notSavedAuth)
      } else if (errorMessage.includes('upload')) {
        setNote(c.notSavedUpload)
      } else {
        setNote(c.notSaved)
      }
    }
  }
  const hand = async () => {
    if (!made) return
    setNote('')
    setHanding(true)
    try {
      if ((await saveFile(made.blob, made.name)) === 'saved')
        setNote(`${w.saved}.`)
    } catch (error) {
      // Extract specific error information
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      // Check for specific error reasons and use appropriate language message
      if (errorMessage.includes('quota')) {
        setNote(c.notSavedQuota)
      } else if (errorMessage.includes('disk')) {
        setNote(c.notSavedDisk)
      } else if (errorMessage.includes('401')) {
        setNote(c.notSavedAuth)
      } else if (errorMessage.includes('upload')) {
        setNote(c.notSavedUpload)
      } else {
        setNote(c.notSaved)
      }
    } finally {
      setHanding(false)
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/gift.html?size=${size.w}x${size.h}#${code}`
    if (
      isTelegram() &&
      openTelegramLink(
        `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(deck.slides[0].t)}`
      )
    )
      return
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches)
      try {
        await navigator.share({ title: deck.slides[0].t, url })
        return
      } catch {
        // Closed, or refused: the link is copied below.
      }
    try {
      await navigator.clipboard.writeText(url)
      setNote(c.shared)
    } catch {
      setNote(w.notCopied)
    }
  }

  return (
    <KitCard
      className={`studio-card${size.h > size.w ? ' is-tall' : ''}`}
      data-testid="studio-card"
    >
      <div
        className="studio-stage"
        ref={stage}
        style={{ aspectRatio: `${size.w} / ${size.h}` }}
      >
        {running ? (
          <iframe
            ref={frame}
            key={`${size.id} ${code}`}
            src={src}
            title={deck.slides[0].t}
            tabIndex={-1}
            style={{
              width: b.w,
              height: b.h,
              left: (room.w - b.w * fit) / 2,
              top: (room.h - b.h * fit) / 2,
              transform: `scale(${fit})`,
            }}
          />
        ) : (
          <button
            type="button"
            className="studio-asleep"
            onClick={() => setWoken(true)}
          >
            <b>{deck.slides[0].t}</b>
            <span>{c.open}</span>
          </button>
        )}
      </div>
      {running ? (
        <div className="studio-row studio-turn">
          <KitButton
            role="round"
            aria-label={w.prev}
            disabled={at === 0}
            onClick={() => turn(at - 1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </KitButton>
          <span>
            {at + 1} / {count}
          </span>
          <KitButton
            role="round"
            aria-label={w.next}
            disabled={at === count - 1}
            onClick={() => turn(at + 1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </KitButton>
        </div>
      ) : null}
      {job ? (
        <div className="studio-row">
          <span className="studio-note" role="status">
            {job.what} · {Math.round(job.done * 100)}%
          </span>
          <KitButton onClick={() => stop.current?.()}>{w.stop}</KitButton>
        </div>
      ) : (
        <div className="studio-row">
          {made ? (
            <KitButton
              role="primary"
              disabled={handing}
              onClick={() => void hand()}
            >
              {handing ? c.handing : c.download(sizeText(made.blob.size))}
            </KitButton>
          ) : null}
          <KitButton
            role={made ? undefined : 'primary'}
            onClick={() => void take('video')}
          >
            {c.save}
          </KitButton>
          <KitButton onClick={() => void share()}>{c.share}</KitButton>
          <KitButton aria-expanded={more} onClick={() => setMore(v => !v)}>
            {c.more}
          </KitButton>
        </div>
      )}
      <VoiceOver
        card={item.id}
        name={name}
        slides={deck.slides}
        lang={lang}
        shoot={async () => {
          setNote('')
          setJob({ what: w.filming, done: 0 })
          const r = await shoot(size, 'video', done =>
            setJob({ what: w.filming, done })
          )
          setJob(null)
          if (r.error) setNote(r.error === 'codec' ? w.noVideo : r.error)
          return r.files?.[0]?.blob ?? null
        }}
      />
      {more && !job ? (
        <div className="studio-more">
          <KitChips
            label={w.format}
            value={size.id}
            options={SIZES.map(s => ({ id: s.id, name: s.id, title: s[lang] }))}
            onPick={onSize}
          />
          <p className="studio-note">
            {size.w} × {size.h} · {size[lang]}
          </p>
          <KitButton onClick={() => void take('images')}>
            {c.pictures}
          </KitButton>
        </div>
      ) : null}
      {item.drawing ? (
        <p className="studio-wait" role="status">
          <i /> {c.drawing}
        </p>
      ) : null}
      {note || item.note ? (
        <p className="studio-note" role="status">
          {note || item.note}
        </p>
      ) : null}
      {live ? <p className="studio-note">{c.edits}</p> : null}
    </KitCard>
  )
}
