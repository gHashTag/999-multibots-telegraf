import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Header } from '@/components/Header'
import { useLanguage } from '@/hooks/useLanguage'
import {
  callOn,
  loadRoadMap,
  RoadRefused,
  type CallResult,
  type RoadMapData,
  type RoadPerson,
} from '@/lib/road'
import {
  DOOR_IDS,
  doorOf,
} from '../../../packages/vibee-atoms/src/welcome-doors'
import '@/components/Kit/kit.css'
import './RoadMap.css'

/**
 * THE HEAT MAP OF THE ONBOARDING, for admins: on which step people stopped,
 * how long the step takes those who passed it, who stands there now, and a
 * message from the bot to call them on. The brighter the cell, the more people
 * the step holds. The server refuses everyone who is not an admin.
 */
const copy = {
  ru: {
    title: 'Тепловая карта онбординга', // cyrillic-ok
    lead: 'Чем светлее клетка, тем больше людей остановилось на этом шаге.', // cyrillic-ok
    steps: {
      value: 'Что умеет двойник',
      how: 'Как это работает',
      club: 'Клуб и оплата',
      connect: 'Вход в Telegram',
      soul: 'Душа',
      voice: 'Голос',
      photo: 'Фото',
      done: 'Двойник готов',
    } as Record<string, string>, // cyrillic-ok
    bot: {
      start: 'Запустили бота',
      menu_shown: 'Увидели меню',
      club_card_shown: 'Увидели клуб',
      club_invoice_created: 'Получили счёт',
      club_paid: 'Оплатили',
    } as Record<string, string>, // cyrillic-ok
    days: (n: number) => `${n} дн.`, // cyrillic-ok
    admins: 'С админами', // cyrillic-ok
    doors: 'Вход', // cyrillic-ok
    allDoors: 'Все входы', // cyrillic-ok
    seen: 'дошли', // cyrillic-ok
    done: 'прошли', // cyrillic-ok
    here: 'стоят', // cyrillic-ok
    time: 'обычно', // cyrillic-ok
    before: 'До приложения, в боте', // cyrillic-ok
    nobody: 'На этом шаге никто не стоит.', // cyrillic-ok
    empty: 'Пока никто не прошёл по экранам: запись началась 26 декабря 2026.', // cyrillic-ok
    call: 'Позвать', // cyrillic-ok
    callAll: (n: number) => `Позвать всех, кого можно: ${n}`, // cyrillic-ok
    sure: (n: number) => `Отправить ${n} сообщ. от бота?`, // cyrillic-ok
    text: 'Бот напишет:', // cyrillic-ok
    waits: {
      on_the_step: 'ещё на шаге',
      called_today: 'сегодня уже звали',
      called_enough: 'звали три раза',
    } as Record<string, string>, // cyrillic-ok
    result: (r: CallResult) =>
      `Отправлено: ${r.sent}. Бот не запущен или закрыт: ${r.no_chat}. Ошибка: ${r.failed}. Ждут: ${r.waiting}.`, // cyrillic-ok
    ago: (h: number) =>
      h < 1
        ? 'меньше часа'
        : h < 48
          ? `${Math.round(h)} ч`
          : `${Math.round(h / 24)} дн.`, // cyrillic-ok
    calls: (n: number) => `звали: ${n}`, // cyrillic-ok
    refused: 'Эта страница только для админов. Войди своим аккаунтом.', // cyrillic-ok
    failed: 'Карта не загрузилась.', // cyrillic-ok
    again: 'Загрузить ещё раз', // cyrillic-ok
    profile: 'В профиль', // cyrillic-ok
    loading: 'Загружаю…', // cyrillic-ok
    sec: (s: number) =>
      s < 90
        ? `${s} с`
        : s < 5400
          ? `${Math.round(s / 60)} мин`
          : `${Math.round(s / 3600)} ч`, // cyrillic-ok
  },
  en: {
    title: 'Onboarding heat map',
    lead: 'The brighter the cell, the more people stopped at this step.',
    steps: {
      value: 'What the twin does',
      how: 'How it works',
      club: 'Club and payment',
      connect: 'Telegram sign-in',
      soul: 'Soul',
      voice: 'Voice',
      photo: 'Photo',
      done: 'The twin is ready',
    } as Record<string, string>,
    bot: {
      start: 'Started the bot',
      menu_shown: 'Saw the menu',
      club_card_shown: 'Saw the club',
      club_invoice_created: 'Got an invoice',
      club_paid: 'Paid',
    } as Record<string, string>,
    days: (n: number) => `${n} days`,
    admins: 'With admins',
    doors: 'Entrance',
    allDoors: 'All entrances',
    seen: 'reached',
    done: 'passed',
    here: 'standing',
    time: 'takes',
    before: 'Before the app, in the bot',
    nobody: 'Nobody stands at this step.',
    empty:
      'Nobody has walked the screens yet: recording began on 26 December 2026.',
    call: 'Call',
    callAll: (n: number) => `Call everyone who may be called: ${n}`,
    sure: (n: number) => `Send ${n} messages from the bot?`,
    text: 'The bot writes:',
    waits: {
      on_the_step: 'still on the step',
      called_today: 'called today',
      called_enough: 'called three times',
    } as Record<string, string>,
    result: (r: CallResult) =>
      `Sent: ${r.sent}. Bot not started or blocked: ${r.no_chat}. Failed: ${r.failed}. Waiting: ${r.waiting}.`,
    ago: (h: number) =>
      h < 1
        ? 'under an hour'
        : h < 48
          ? `${Math.round(h)} h`
          : `${Math.round(h / 24)} days`,
    calls: (n: number) => `calls: ${n}`,
    refused: 'This page is for admins only. Sign in with your account.',
    failed: 'The map did not load.',
    again: 'Load again',
    profile: 'To the profile',
    loading: 'Loading…',
    sec: (s: number) =>
      s < 90
        ? `${s} s`
        : s < 5400
          ? `${Math.round(s / 60)} min`
          : `${Math.round(s / 3600)} h`,
  },
}

const SPANS = [7, 30, 90]
const share = (part: number, of: number) =>
  of ? Math.round((100 * part) / of) : 0

export default function RoadMap() {
  const { lang } = useLanguage()
  const c = lang === 'ru' ? copy.ru : copy.en
  const [days, setDays] = useState(30)
  const [admins, setAdmins] = useState(false)
  const [door, setDoor] = useState<string | null>(null)
  const [map, setMap] = useState<RoadMapData | null>(null)
  const [error, setError] = useState<number | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const load = useCallback(() => {
    loadRoadMap(days, admins, door).then(
      m => {
        setError(null)
        setMap(m)
      },
      e => setError(e instanceof RoadRefused ? e.status : 0)
    )
  }, [days, admins, door])
  useEffect(load, [load])

  const call = async (
    who: { id: string } | { step: string; door?: string }
  ) => {
    setBusy(true)
    setAsking(false)
    try {
      setNote(c.result(await callOn(who)))
      load()
    } catch {
      setNote(c.failed)
    }
    setBusy(false)
  }

  const most = Math.max(1, ...(map?.steps.map(s => s.seen) ?? []))
  const hottest = Math.max(1, ...(map?.steps.map(s => s.here) ?? []))
  const botMost = Math.max(1, ...(map?.bot.map(b => b.people) ?? []))
  const walked = (map?.steps ?? []).some(s => s.seen > 0)

  const people = (step: string) => {
    const all: RoadPerson[] = map?.standing.filter(p => p.step === step) ?? []
    const free = all.filter(p => !p.wait && !p.admin).length
    if (!all.length) return <p className="heatmap__quiet">{c.nobody}</p>
    return (
      <div className="heatmap__people">
        <p className="heatmap__text">
          <span>{c.text}</span> {map?.texts[step]}
        </p>
        <ul>
          {all.map(p => (
            <li key={p.id}>
              <span>
                <b>{p.name || (p.username ? `@${p.username}` : p.id)}</b>
                <small>
                  {[
                    p.name && p.username ? `@${p.username}` : '',
                    c.ago((Date.now() - Date.parse(p.since)) / 3_600_000),
                    p.calls ? c.calls(p.calls) : '',
                    p.trouble ?? '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
              {p.wait ? (
                <em>{c.waits[p.wait] ?? p.wait}</em>
              ) : (
                <button
                  type="button"
                  disabled={busy || p.admin}
                  onClick={() => void call({ id: p.id })}
                >
                  {c.call}
                </button>
              )}
            </li>
          ))}
        </ul>
        {free > 1 && (
          <button
            type="button"
            className={asking ? 'heatmap__all is-asking' : 'heatmap__all'}
            disabled={busy}
            onClick={() =>
              asking
                ? void call({ step, ...(door ? { door } : {}) })
                : setAsking(true)
            }
          >
            {asking ? c.sure(Math.min(free, 30)) : c.callAll(free)}
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <Header />
      <main className="heatmap kit-sky">
        <h1>{c.title}</h1>
        <p className="heatmap__lead">{c.lead}</p>
        <div className="heatmap__tools">
          {SPANS.map(n => (
            <button
              key={n}
              type="button"
              aria-pressed={days === n}
              onClick={() => setDays(n)}
            >
              {c.days(n)}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={admins}
            onClick={() => setAdmins(a => !a)}
          >
            {c.admins}
          </button>
        </div>
        <div className="heatmap__tools" role="group" aria-label={c.doors}>
          {[null, ...DOOR_IDS].map(id => (
            <button
              key={id ?? 'all'}
              type="button"
              aria-pressed={door === id}
              onClick={() => setDoor(id)}
            >
              {id ? doorOf(id).name : c.allDoors}
            </button>
          ))}
        </div>

        {error !== null && (
          <div className="heatmap__quiet" role="alert">
            <p>{error === 401 || error === 403 ? c.refused : c.failed}</p>
            {error === 401 || error === 403 ? (
              <Link to="/profile">{c.profile}</Link>
            ) : (
              <button type="button" onClick={load}>
                {c.again}
              </button>
            )}
          </div>
        )}
        {!map && error === null && (
          <p className="heatmap__quiet">{c.loading}</p>
        )}
        {note && (
          <p className="heatmap__note" role="status">
            {note}
          </p>
        )}

        {map && error === null && (
          <>
            {!walked && <p className="heatmap__quiet">{c.empty}</p>}
            <ol className="heatmap__steps">
              {map.steps.map((s, i) => {
                const heat = s.here / hottest
                return (
                  <li key={s.step}>
                    <button
                      type="button"
                      className="heatmap__row"
                      aria-expanded={open === s.step}
                      onClick={() => {
                        setAsking(false)
                        setOpen(o => (o === s.step ? null : s.step))
                      }}
                    >
                      <span
                        className="heatmap__heat"
                        style={{
                          background: `rgba(248,248,248,${s.here ? 0.12 + 0.88 * heat : 0.03})`,
                          color: s.here && heat > 0.45 ? '#000' : '#f8f8f8',
                        }}
                      >
                        <b>{s.here}</b>
                        <small>{c.here}</small>
                      </span>
                      <span className="heatmap__what">
                        <span className="heatmap__name">
                          <i>{i + 1}</i>
                          {c.steps[s.step] ?? s.step}
                        </span>
                        <span className="heatmap__bar" aria-hidden="true">
                          <i style={{ width: `${share(s.seen, most)}%` }} />
                          <i style={{ width: `${share(s.done, most)}%` }} />
                        </span>
                        <span className="heatmap__nums">
                          {c.seen} {s.seen} · {c.done} {s.done}
                          {s.seen ? ` (${share(s.done, s.seen)}%)` : ''}
                          {s.medianSeconds !== null
                            ? ` · ${c.time} ${c.sec(s.medianSeconds)}`
                            : ''}
                        </span>
                      </span>
                    </button>
                    {open === s.step && people(s.step)}
                  </li>
                )
              })}
            </ol>
            <h2>{c.before}</h2>
            <ul className="heatmap__bot">
              {map.bot.map(b => (
                <li key={b.event}>
                  <span>{c.bot[b.event] ?? b.event}</span>
                  <span className="heatmap__bar" aria-hidden="true">
                    <i style={{ width: '0%' }} />
                    <i style={{ width: `${share(b.people, botMost)}%` }} />
                  </span>
                  <b>{b.people}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  )
}
