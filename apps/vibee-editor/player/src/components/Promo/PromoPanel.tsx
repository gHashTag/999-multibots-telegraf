/**
 * THE FACTORY OF PROMOTION IN THE CHAT OF THE TELEGRAM AGENT
 * (automation/promo-factory.t27): the agent brings a plan by itself, the
 * person looks at it and presses start once. The pictures and the films are
 * taken here, on the device, by the player of star particles.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { ConnectTelegram } from '@/components/Profile/ConnectTelegram'
import { AgStateDot, AgStatusLine, type AgState } from '@/components/Kit/agent'
import { KitArea, KitButton, KitCard } from '@/components/Kit/controls'
import {
  doPromo,
  filmItem,
  mediaAt,
  promoPlaces,
  seePromo,
  type PromoItem,
  type PromoPlace,
  type PromoView,
} from '@/lib/promo'
import { promoCopy } from './copy'
import './Promo.css'

const DOT: Record<string, AgState> = {
  planned: 'idle',
  sending: 'ongoing',
  sent: 'done',
  failed: 'error',
  skipped: 'idle',
  unknown: 'warning',
}
const FEW = 3
const LEELA = 'leela_chakra_ai_bot'

export function PromoPanel({ lang }: { lang: 'ru' | 'en' }) {
  const c = promoCopy(lang)
  const { t } = useLanguage()
  const [view, setView] = useState<PromoView | null>(null)
  const [error, setError] = useState('')
  const [places, setPlaces] = useState<PromoPlace[] | null>(null)
  const [looking, setLooking] = useState(false)
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [stories, setStories] = useState(true)
  const [insta, setInsta] = useState(false)
  const [setup, setSetup] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [film, setFilm] = useState<{ n: number; of: number; p: number } | null>(
    null
  )
  const stop = useRef<(() => void) | null>(null)
  const halted = useRef(false)

  const take = useCallback((v: PromoView) => {
    setView(v)
    setStories(v.stories)
    setInsta(v.instagram.on)
    setChosen(new Set(v.places.map(p => p.id)))
  }, [])
  useEffect(() => {
    let live = true
    seePromo().then(
      v => live && take(v),
      e => live && setError(String((e as { code?: string }).code ?? ''))
    )
    return () => {
      live = false
      halted.current = true
      stop.current?.()
    }
  }, [take])

  /** The person's Telegram has to be connected (again) before anything goes. */
  const cut = /session has expired|is not connected/i.test(error)
  const say = (e: string) => (cut ? c.reconnect : (c.errors[e] ?? e))
  const act = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      const a = await doPromo(body)
      if (a.ok) take(a)
      else setError(a.error ?? '')
      return a.ok
    } catch (e) {
      setError((e as { code?: string }).code ?? String(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  const look = async (anew = false) => {
    setSetup(true)
    if ((places && !anew) || looking) return
    setLooking(true)
    setError('')
    const a = await promoPlaces().catch(e => ({
      places: undefined,
      error: String((e as Error).message),
    }))
    setLooking(false)
    if (!a.places) return setError(a.error ?? '')
    setPlaces(a.places)
  }

  /** Everything that has no picture yet, in the order it goes out. */
  const shoot = async (list: PromoItem[]) => {
    halted.current = false
    setError('')
    const done = new Set<string>()
    for (const [i, x] of list.entries()) {
      if (halted.current) break
      const key = `${x.kind} ${x.subject}`
      if (done.has(key)) continue
      setFilm({ n: i + 1, of: list.length, p: 0 })
      try {
        const went = await filmItem(
          x,
          p => setFilm({ n: i + 1, of: list.length, p }),
          end => (stop.current = end)
        )
        if (!went) break
        done.add(key)
      } catch (e) {
        setError((e as Error).message === 'codec' ? c.noFilm : String(e))
        break
      }
    }
    setFilm(null)
    await seePromo().then(take, () => undefined)
  }

  if (!view)
    return error && error !== 'unauthorized' ? (
      <KitCard className="studio-card">
        <p className="studio-note">{say(error)}</p>
      </KitCard>
    ) : null

  const planned = view.plan.filter(x => x.state === 'planned')
  const gone = view.plan.filter(x => x.state !== 'planned').slice(-6)
  const missing = planned.filter(x => !x.filmed)
  const shown = all ? planned : planned.slice(0, FEW)
  const when = (at: number) =>
    new Date(at).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-GB', {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })

  const item = (x: PromoItem) => (
    <li key={x.id} className="promo-item">
      <button
        type="button"
        aria-expanded={open === x.id}
        onClick={() => {
          setOpen(o => (o === x.id ? null : x.id))
          setText(null)
        }}
      >
        <AgStateDot state={DOT[x.state] ?? 'idle'} />
        <span className="promo-when">{when(x.at)}</span>
        <span className="promo-kind">{c.kinds[x.kind]}</span>
        <b>{x.slides[0].t}</b>
        {x.state === 'planned' ? null : (
          <span className="promo-count">{c.clicks(x.clicks)}</span>
        )}
      </button>
      {open === x.id ? (
        <div className="promo-open">
          {x.filmed ? (
            <div className="promo-media">
              {x.kind === 'story' ? (
                <video src={mediaAt(x)} controls muted playsInline />
              ) : (
                [0, 1, 2].map(n => (
                  <img
                    key={n}
                    src={mediaAt(x, n)}
                    alt={x.slides[n].t}
                    onError={e => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ))
              )}
            </div>
          ) : null}
          {text === null ? (
            <p className="promo-text">
              {x.kind === 'story' ? x.slides[0].t : x.text}
            </p>
          ) : (
            <KitArea
              value={text}
              rows={6}
              maxLength={900}
              aria-label={c.edit}
              onChange={e => setText(e.target.value)}
            />
          )}
          {x.went.map((w, i) =>
            w.error ? (
              <p key={i} className="studio-note">
                {w.title ? `${w.title}: ` : ''}
                {say(w.error)}
              </p>
            ) : null
          )}
          {x.state === 'planned' ? (
            <div className="studio-row">
              {x.kind === 'story' ? null : text === null ? (
                <KitButton onClick={() => setText(x.text)}>{c.edit}</KitButton>
              ) : (
                <KitButton
                  role="primary"
                  disabled={busy || !text.trim()}
                  onClick={() =>
                    void act({ do: 'text', id: x.id, text }).then(
                      ok => ok && setText(null)
                    )
                  }
                >
                  {c.keep}
                </KitButton>
              )}
              <KitButton
                disabled={busy}
                onClick={() => void act({ do: 'skip', id: x.id })}
              >
                {c.skip}
              </KitButton>
              {view.running && x.filmed ? (
                <KitButton
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(c.sure))
                      void act({ do: 'now', id: x.id })
                  }}
                >
                  {c.now}
                </KitButton>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  )

  return (
    <KitCard className="studio-card promo" data-testid="promo-panel">
      <header className="run-head">
        <b>{c.title}</b>
        <span className="run-state" role="status">
          <AgStateDot state={view.running ? 'ongoing' : 'idle'} />
        </span>
      </header>
      <p className="studio-note">
        {view.running
          ? `${c.goes} ${view.places.map(p => p.title).join(', ')}`
          : c.offer}
      </p>
      <ol className="promo-list">{shown.map(item)}</ol>
      {planned.length > FEW ? (
        <KitButton onClick={() => setAll(v => !v)}>
          {all ? c.less : c.more}
        </KitButton>
      ) : null}
      {film ? (
        <div className="studio-row">
          <AgStatusLine
            compact
            action={c.filming(film.n, film.of)}
            elapsed={`${Math.round(film.p * 100)}%`}
          />
          <KitButton
            onClick={() => {
              halted.current = true
              stop.current?.()
            }}
          >
            {c.stop}
          </KitButton>
        </div>
      ) : missing.length ? (
        <KitButton onClick={() => void shoot(missing)}>
          {c.film(missing.length)}
        </KitButton>
      ) : null}
      {setup ? (
        <div className="promo-setup">
          <p className="studio-note">{c.where}</p>
          {looking ? <AgStatusLine compact action={c.finding} /> : null}
          {places && !places.length ? (
            <p className="studio-note">{c.none}</p>
          ) : null}
          <div className="kit-chips">
            {(places ?? []).map(p => (
              <KitButton
                key={p.id}
                role="chip"
                on={chosen.has(p.id)}
                onClick={() =>
                  setChosen(was => {
                    const next = new Set(was)
                    if (!next.delete(p.id)) next.add(p.id)
                    return next
                  })
                }
              >
                {p.title}
              </KitButton>
            ))}
            <KitButton
              role="chip"
              on={stories}
              onClick={() => setStories(v => !v)}
            >
              {c.stories}
            </KitButton>
            {view.instagram.account ? (
              <KitButton
                role="chip"
                on={insta}
                onClick={() => setInsta(v => !v)}
              >
                Instagram @{view.instagram.account}
              </KitButton>
            ) : null}
          </div>
        </div>
      ) : null}
      {error ? <p className="studio-note">{say(error)}</p> : null}
      {cut ? (
        <ConnectTelegram
          again={() => {
            setPlaces(null)
            void look(true)
          }}
        />
      ) : null}
      <div className="studio-row">
        {setup ? (
          <KitButton
            role="primary"
            disabled={busy || looking || !(chosen.size || stories || insta)}
            onClick={() =>
              void act({
                do: 'start',
                places: [...chosen],
                stories,
                instagram: insta,
              }).then(ok => ok && setSetup(false))
            }
          >
            {view.running ? c.save : c.start}
          </KitButton>
        ) : (
          <KitButton
            role={view.running ? 'quiet' : 'primary'}
            onClick={() => void look()}
          >
            {view.running ? c.change : c.find}
          </KitButton>
        )}
        {view.running ? (
          <KitButton disabled={busy} onClick={() => void act({ do: 'pause' })}>
            {c.pause}
          </KitButton>
        ) : null}
        {view.instagram.account ? null : (
          <a className="kit-quiet" href="/profile">
            {c.connect}
          </a>
        )}
      </div>
      {gone.length ? (
        <>
          <p className="studio-note">{c.gone}</p>
          <ol className="promo-list">{gone.map(item)}</ol>
        </>
      ) : null}
      {view.admin ? (
        <details className="promo-managers">
          <summary>
            {c.managers}
            {view.managers.length ? ` (${view.managers.length})` : ''}
          </summary>
          <p className="studio-note">{c.managersLead}</p>
          <div className="kit-chips">
            {view.managers.map(m => (
              <KitButton
                key={m}
                role="chip"
                title={t('chat.conv.delete')}
                onClick={() => void act({ do: 'manager', name: m, off: true })}
              >
                @{m} ×
              </KitButton>
            ))}
          </div>
          <form
            className="run-answer"
            onSubmit={e => {
              e.preventDefault()
              void act({ do: 'manager', name }).then(ok => ok && setName(''))
            }}
          >
            <input
              value={name}
              placeholder={c.user}
              aria-label={c.user}
              onChange={e => setName(e.target.value)}
            />
            <KitButton type="submit" disabled={busy || !name.trim()}>
              {c.add}
            </KitButton>
          </form>
        </details>
      ) : view.links[LEELA] ? (
        <p className="studio-note">{c.joined}</p>
      ) : (
        <KitButton
          disabled={busy}
          onClick={() => void act({ do: 'join', name: LEELA })}
        >
          {c.join}
        </KitButton>
      )}
    </KitCard>
  )
}
