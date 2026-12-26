import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { Link } from 'react-router-dom'
import { FileText, Loader2, Mic, ScanFace } from 'lucide-react'
import { openLoginAtom, userAtom } from '@/atoms/user'
import { clubStatusAtom, loadClubStatusAtom } from '@/atoms/club'
import { saveSoulAtom } from '@/atoms/soul'
import { Header } from '@/components/Header'
import { Confirm } from '@/components/Passport/Confirm'
import { PassportCard } from '@/components/Passport/PassportCard'
import { VoicePlayer } from '@/components/Passport/VoicePlayer'
import { passportCopy, passportDate } from '@/components/Passport/copy'
import { canRecord, useRecorder } from '@/components/Passport/useRecorder'
import { isAdmin } from '@/config/admin'
import { useLanguage } from '@/hooks/useLanguage'
import type { ApiError } from '@/lib/apiFetch'
import * as api from '@/lib/passport'
import { passportPng } from '@/lib/passportImage'
import {
  soulPreview,
  type PassportStep,
} from '../../../packages/vibee-atoms/src/digital-passport'
import {
  COPIED_MS,
  SOUL_MAX_CHARS,
} from '../../../packages/vibee-atoms/src/spec/digital-passport.gen'
import '@/components/Kit/kit.css'
import '@/components/Passport/Passport.css'

type Question =
  | { ask: 'step'; step: PassportStep }
  | { ask: 'withdraw'; kind: api.ConsentKind }
  | { ask: 'all' }

const icons = { soul: FileText, voice: Mic, face: ScanFace }

export function PassportPage() {
  const { lang } = useLanguage()
  const t = passportCopy(lang)
  const user = useAtomValue(userAtom)
  const openLogin = useSetAtom(openLoginAtom)
  const saveSoul = useSetAtom(saveSoulAtom)
  const club = useAtomValue(clubStatusAtom)
  const loadClub = useSetAtom(loadClubStatusAtom)

  const [data, setData] = useState<api.PassportAnswer | null>(null)
  const [gate, setGate] = useState<
    'signIn' | 'closed' | 'failed' | 'deleted' | null
  >(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [question, setQuestion] = useState<Question | null>(null)
  const [open, setOpen] = useState<PassportStep | null>(null)
  const [skipped, setSkipped] = useState<PassportStep[]>([])
  const [agreed, setAgreed] = useState({ voice: false, face: false })
  const [draft, setDraft] = useState('')
  const [whole, setWhole] = useState(false)
  const [copied, setCopied] = useState(false)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [voice, setVoice] = useState<Blob | null>(null)
  const panels = useRef<Partial<Record<PassportStep, HTMLElement | null>>>({})

  const say = useCallback(
    (e: unknown) => {
      const code = (e as ApiError)?.code ?? ''
      setError(t.errors[code] ?? t.errors.other)
    },
    [t]
  )

  /** Every change answers with the whole passport; the screen shows that. */
  const run = useCallback(
    async (job: () => Promise<api.PassportAnswer | void>) => {
      setBusy(true)
      setError(null)
      try {
        const next = await job()
        if (next) setData(next)
        return true
      } catch (e) {
        if ((e as ApiError)?.status === 401) setGate('signIn')
        else say(e)
        return false
      } finally {
        setBusy(false)
      }
    },
    [say]
  )

  const load = useCallback(
    () =>
      api.loadPassport().then(
        d => {
          setData(d)
          setGate(null)
        },
        e =>
          setGate(
            (e as ApiError)?.status === 401
              ? 'signIn'
              : (e as ApiError)?.code === 'closed'
                ? 'closed'
                : 'failed'
          )
      ),
    []
  )

  // Again after a sign-in: the person changed, so the passport did.
  useEffect(() => {
    void load()
    void loadClub()
  }, [load, loadClub, user?.id])

  const passport = data?.passport
  const at = (id: PassportStep) => passport?.steps.find(s => s.id === id)
  const faceAt = at('face')?.at
  const voiceAt = at('voice')?.at

  const photoKind = passport?.photo ?? null
  useEffect(() => {
    if (!photoKind) return
    let url = ''
    let alive = true
    api.loadFile(photoKind).then(
      blob => {
        if (!alive) return
        url = URL.createObjectURL(blob)
        setPhoto({ blob, url })
      },
      () => undefined // The card draws a monogram.
    )
    return () => {
      alive = false
      setPhoto(null)
      if (url) URL.revokeObjectURL(url)
    }
  }, [photoKind, faceAt])

  useEffect(() => {
    if (!voiceAt) return
    let alive = true
    api.loadFile('voice').then(blob => alive && setVoice(blob), say)
    return () => {
      alive = false
      setVoice(null)
    }
  }, [voiceAt, say])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  const upload = (kind: api.ConsentKind, file: Blob | undefined) => {
    if (!file) return
    void run(async () => {
      await api.giveConsent(kind)
      return api.uploadFile(kind, file)
    }).then(ok => ok && setOpen(null))
  }
  const recorder = useRecorder(sound => upload('voice', sound))

  if (!passport || gate) {
    return (
      <Shell>
        <div className="pass-gate" role={gate ? 'alert' : 'status'}>
          {gate === 'signIn' ? (
            <>
              <h1>{t.signIn}</h1>
              <p>{t.signInWhy}</p>
              <button
                type="button"
                className="pass-btn pass-btn--main"
                onClick={() => openLogin(null)}
              >
                {t.signInButton}
              </button>
            </>
          ) : gate === 'closed' ? (
            <>
              <h1>{t.closed}</h1>
              <p>{t.closedWhy}</p>
            </>
          ) : gate ? (
            <>
              <h1>{gate === 'deleted' ? t.deleted : t.errors.unavailable}</h1>
              <button
                type="button"
                className="pass-btn pass-btn--main"
                onClick={() => void load()}
              >
                {gate === 'deleted' ? t.startOver : t.retry}
              </button>
            </>
          ) : (
            <p>
              <Loader2 className="pass-spin" size={20} aria-hidden="true" />{' '}
              {t.loading}
            </p>
          )}
        </div>
      </Shell>
    )
  }

  const admin = data.admin || isAdmin()
  const has = (id: PassportStep) => at(id)?.state === 'ready'
  const readyCount = passport.steps.filter(s => s.state === 'ready').length
  const next = passport.steps.find(
    s => s.state !== 'ready' && !skipped.includes(s.id)
  )?.id
  const link = passport.is_public ? api.publicPageUrl(passport.token) : null
  const live = (kind: api.ConsentKind) =>
    passport.consents.some(c => c.kind === kind && !c.revoked_at)

  const edit = (id: PassportStep) => {
    if (id === 'soul') setDraft(passport.soul ?? '')
    setOpen(id)
    // After the panel is on the page.
    window.requestAnimationFrame(() => {
      const el = panels.current[id]
      el?.scrollIntoView?.({ block: 'start' })
      el?.focus({ preventScroll: true })
    })
  }

  const confirmed = (q: Question) => {
    setQuestion(null)
    if (q.ask === 'all') {
      void run(async () => {
        await api.deletePassport()
        setGate('deleted')
        setData(null)
      })
      return
    }
    void run(() =>
      q.ask === 'step' ? api.deleteStep(q.step) : api.withdrawConsent(q.kind)
    )
  }

  const consentBox = (kind: api.ConsentKind) =>
    live(kind) ? null : (
      <label className="pass-check">
        <input
          type="checkbox"
          checked={agreed[kind]}
          onChange={e => setAgreed(a => ({ ...a, [kind]: e.target.checked }))}
        />
        <span>{kind === 'voice' ? t.voiceConsent : t.faceConsent}</span>
      </label>
    )
  const may = (kind: api.ConsentKind) => live(kind) || agreed[kind]

  const picker = (kind: api.ConsentKind, label: string, accept: string) => (
    <label
      className="pass-btn pass-file"
      aria-disabled={busy || !may(kind) || recorder.left !== null}
    >
      {label}
      <input
        type="file"
        accept={accept}
        disabled={busy || !may(kind) || recorder.left !== null}
        onChange={e => {
          upload(kind, e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </label>
  )

  const toggle = (
    key: 'is_public' | 'show_face' | 'show_voice',
    label: string,
    note: string | null,
    blocked: boolean
  ) => (
    <label className="pass-switch">
      <span>
        <strong>{label}</strong>
        {note && <small id={`pass-${key}`}>{note}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-describedby={note ? `pass-${key}` : undefined}
        checked={passport[key]}
        disabled={busy || blocked}
        onChange={e =>
          void run(() => api.saveSettings({ [key]: e.target.checked }))
        }
      />
    </label>
  )

  // A switch that is already on can always be turned off.
  const mediaNote = (id: api.ConsentKind) =>
    !has(id)
      ? id === 'face'
        ? t.needsFace
        : t.needsVoice
      : !passport.is_public
        ? t.needsPublic
        : passport.paused
          ? t.pausedHides
          : null

  const preview = passport.soul ? soulPreview(passport.soul) : null

  return (
    <Shell>
      <PassportCard
        lang={lang}
        number={passport.number}
        name={passport.name}
        username={passport.username}
        status={passport.status}
        issuedAt={passport.issued_at}
        photoUrl={photo?.url ?? null}
        link={link}
      />
      {!passport.name && <p className="pass-note">{t.noNameHint}</p>}
      {error && (
        <p className="pass-error" role="alert">
          {error}
        </p>
      )}

      <section aria-labelledby="pass-progress">
        <h2 id="pass-progress">{t.progress}</h2>
        <p className="pass-note">
          {readyCount === passport.steps.length
            ? t.progressReady
            : t.progressLeft(readyCount)}
        </p>
        <ul className="kit-steps" aria-hidden="true">
          {passport.steps.map((s, i) => (
            <li key={s.id} data-on={i < readyCount} />
          ))}
        </ul>
        <ol className="pass-steps">
          {passport.steps.map(s => {
            const Icon = icons[s.id]
            return (
              <li key={s.id} data-state={s.state}>
                <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
                <h3>{t.steps[s.id]}</h3>
                <p>
                  {t.states[s.state]}
                  {s.at && <small>{passportDate(s.at, lang)}</small>}
                </p>
                <div className="pass-row">
                  <button
                    type="button"
                    className="pass-link"
                    aria-label={`${s.at ? t.edit : t.add}: ${t.steps[s.id]}`}
                    onClick={() => edit(s.id)}
                  >
                    {s.at ? t.edit : t.add}
                  </button>
                  {s.at && (
                    <button
                      type="button"
                      className="pass-link"
                      aria-label={`${t.remove}: ${t.steps[s.id]}`}
                      disabled={busy}
                      onClick={() => setQuestion({ ask: 'step', step: s.id })}
                    >
                      {t.remove}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
        {next && (
          <div className="pass-stack">
            <button
              type="button"
              className="pass-btn pass-btn--main"
              onClick={() => edit(next)}
            >
              {t.finish(t.steps[next])}
            </button>
            {admin && (
              <>
                <button
                  type="button"
                  className="pass-btn pass-btn--admin"
                  onClick={() => setSkipped(list => [...list, next])}
                >
                  {t.skip}
                </button>
                <p className="pass-note">{t.skipNote}</p>
              </>
            )}
          </div>
        )}
      </section>

      {open === 'face' && (
        <section
          aria-labelledby="pass-face"
          tabIndex={-1}
          ref={el => {
            panels.current.face = el
          }}
        >
          <h2 id="pass-face">{t.faceTitle}</h2>
          <p className="pass-note">{t.faceWhy}</p>
          {consentBox('face')}
          {!may('face') && <p className="pass-note">{t.consentFirst}</p>}
          <div className="pass-row">
            <button
              type="button"
              className="pass-btn"
              disabled={busy || !may('face') || !passport.has_avatar}
              onClick={() =>
                void run(async () => {
                  await api.giveConsent('face')
                  return api.takeTelegramPhoto()
                }).then(ok => ok && setOpen(null))
              }
            >
              {t.faceTelegram}
            </button>
            {picker('face', t.faceUpload, 'image/jpeg,image/png,image/webp')}
            <button
              type="button"
              className="pass-link"
              onClick={() => setOpen(null)}
            >
              {t.cancel}
            </button>
          </div>
          <p className="pass-note">
            {passport.has_avatar ? t.faceLimits : t.faceNoTelegram}
          </p>
        </section>
      )}

      <section
        aria-labelledby="pass-voice"
        tabIndex={-1}
        ref={el => {
          panels.current.voice = el
        }}
      >
        <h2 id="pass-voice">{t.voiceTitle}</h2>
        {voice ? (
          <VoicePlayer lang={lang} blob={voice} />
        ) : (
          <p className="pass-note">
            {passport.voice_cloned ? t.voiceCloned : t.voiceEmpty}
          </p>
        )}
        {consentBox('voice')}
        {!may('voice') && <p className="pass-note">{t.consentFirst}</p>}
        <div className="pass-row">
          <button
            type="button"
            className="pass-btn"
            disabled={busy || !may('voice') || !canRecord()}
            onClick={() =>
              recorder.left === null
                ? void recorder.start().catch(() => setError(t.micRefused))
                : recorder.stop()
            }
          >
            {recorder.left !== null
              ? t.recording(recorder.left)
              : voiceAt
                ? t.recordAgain
                : t.record}
          </button>
          {picker('voice', t.voiceUpload, 'audio/*,video/webm,video/mp4')}
        </div>
        <p className="pass-note">{canRecord() ? t.voiceLimits : t.noMic}</p>
      </section>

      <section
        aria-labelledby="pass-soul"
        tabIndex={-1}
        ref={el => {
          panels.current.soul = el
        }}
      >
        <h2 id="pass-soul">{t.soulTitle}</h2>
        {open === 'soul' ? (
          <form
            className="pass-stack"
            onSubmit={e => {
              e.preventDefault()
              void run(async () => {
                if (!(await saveSoul(draft))) throw new Error('soul not saved')
                return api.loadPassport()
              }).then(ok => ok && setOpen(null))
            }}
          >
            <textarea
              aria-label={t.soulLabel}
              rows={10}
              maxLength={SOUL_MAX_CHARS}
              placeholder={t.soulPlaceholder}
              value={draft}
              onChange={e => setDraft(e.target.value)}
            />
            <div className="pass-row">
              <button
                type="submit"
                className="pass-btn pass-btn--main"
                disabled={busy || !draft.trim()}
              >
                {busy ? t.saving : t.save}
              </button>
              <button
                type="button"
                className="pass-btn"
                onClick={() => setOpen(null)}
              >
                {t.cancel}
              </button>
            </div>
          </form>
        ) : preview && passport.soul ? (
          <>
            <pre id="pass-soul-text" className="pass-soul">
              {whole ? passport.soul : preview.text}
            </pre>
            <div className="pass-row">
              {preview.more && (
                <button
                  type="button"
                  className="pass-btn"
                  aria-expanded={whole}
                  aria-controls="pass-soul-text"
                  onClick={() => setWhole(w => !w)}
                >
                  {whole ? t.soulLess : t.soulMore}
                </button>
              )}
              <button
                type="button"
                className="pass-btn"
                onClick={() =>
                  void run(() =>
                    api.saveBlob(
                      new Blob([passport.soul ?? ''], {
                        type: 'text/markdown',
                      }),
                      'SOUL.md'
                    )
                  )
                }
              >
                {t.soulDownload}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="pass-note">{t.soulEmpty}</p>
            <div className="pass-row">
              <button
                type="button"
                className="pass-btn"
                onClick={() => edit('soul')}
              >
                {t.soulWrite}
              </button>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="pass-privacy">
        <h2 id="pass-privacy">{t.privacy}</h2>
        {toggle('is_public', t.publicPage, t.publicPageNote, false)}
        {toggle(
          'show_face',
          t.showFace,
          mediaNote('face'),
          !passport.show_face && (!has('face') || !passport.is_public)
        )}
        {toggle(
          'show_voice',
          t.showVoice,
          mediaNote('voice'),
          !passport.show_voice && (!has('voice') || !passport.is_public)
        )}
        <h3>{t.consents}</h3>
        {passport.consents.length === 0 ? (
          <p className="pass-note">{t.noConsents}</p>
        ) : (
          <ul className="pass-consents">
            {passport.consents.map(c => (
              <li key={`${c.kind}-${c.granted_at}`}>
                <span>
                  <strong>{t.scopes[c.kind]}</strong>
                  <small>
                    {t.given}: {passportDate(c.granted_at, lang)}
                    {c.revoked_at &&
                      ` · ${t.withdrawn}: ${passportDate(c.revoked_at, lang)}`}
                  </small>
                </span>
                {!c.revoked_at && (
                  <button
                    type="button"
                    className="pass-link"
                    aria-label={`${t.withdraw}: ${t.scopes[c.kind]}`}
                    disabled={busy}
                    onClick={() =>
                      setQuestion({ ask: 'withdraw', kind: c.kind })
                    }
                  >
                    {t.withdraw}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {club && !club.anonymous && (
        <section aria-labelledby="pass-plan">
          <h2 id="pass-plan">{t.plan}</h2>
          <p>
            <strong>
              {t.planClub(
                club.stars.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-GB'),
                club.period_days
              )}
            </strong>
          </p>
          <p className="pass-note">
            {club.paid && club.until
              ? t.planPaid(passportDate(club.until, lang))
              : club.active
                ? t.planFree
                : t.planOff}
          </p>
          {club.paid ? (
            <p className="pass-note">{t.planManage}</p>
          ) : (
            !club.active && (
              <div className="pass-row">
                <Link className="pass-btn" to="/profile">
                  {t.planJoin}
                </Link>
              </div>
            )
          )}
        </section>
      )}

      <section aria-labelledby="pass-actions">
        <h2 id="pass-actions">{t.actions}</h2>
        <div className="pass-row">
          <button
            type="button"
            className="pass-btn"
            disabled={busy}
            onClick={() =>
              void run(async () =>
                api.saveBlob(
                  await passportPng({
                    title: t.page,
                    name: passport.name || t.noName,
                    username: passport.username,
                    number: passport.number,
                    issuedAt: passport.issued_at,
                    rows: [
                      [t.number, passport.number],
                      [t.issued, passportDate(passport.issued_at, lang)],
                      [t.status, t.statuses[passport.status]],
                    ],
                    photo: photo?.blob ?? null,
                    link,
                  }),
                  `${passport.number}.png`
                )
              )
            }
          >
            {t.download}
          </button>
          <button
            type="button"
            className="pass-btn"
            disabled={!link}
            aria-describedby={link ? undefined : 'pass-copy-off'}
            onClick={() =>
              link &&
              void run(async () => {
                await navigator.clipboard.writeText(link)
                setCopied(true)
              })
            }
          >
            <span aria-live="polite">{copied ? t.copied : t.copyLink}</span>
          </button>
          {link && (
            <Link className="pass-btn" to={`/passport/p/${passport.token}`}>
              {t.openPublic}
            </Link>
          )}
          <button
            type="button"
            className="pass-btn"
            disabled={busy}
            onClick={() =>
              void run(async () =>
                api.saveBlob(await api.loadExport(), `${passport.number}.zip`)
              )
            }
          >
            {t.export}
          </button>
          <button
            type="button"
            className="pass-btn"
            disabled={busy}
            onClick={() =>
              void run(() => api.saveSettings({ paused: !passport.paused }))
            }
          >
            {passport.paused ? t.resumePassport : t.pausePassport}
          </button>
        </div>
        <ul className="pass-notes">
          {!link && <li id="pass-copy-off">{t.copyOff}</li>}
          <li>{t.exportNote}</li>
          <li>{t.pauseNote}</li>
        </ul>
      </section>

      <section className="pass-danger" aria-labelledby="pass-danger">
        <h2 id="pass-danger">{t.danger}</h2>
        <p className="pass-note">{t.dangerNote}</p>
        <div className="pass-row">
          <button
            type="button"
            className="pass-btn pass-btn--danger"
            disabled={busy}
            onClick={() => setQuestion({ ask: 'all' })}
          >
            {t.deleteAll}
          </button>
        </div>
      </section>

      {question && (
        <Confirm
          lang={lang}
          {...(question.ask === 'step'
            ? { ...t.confirmStep[question.step], action: t.remove }
            : question.ask === 'withdraw'
              ? { ...t.confirmWithdraw[question.kind], action: t.withdraw }
              : { ...t.confirmAll, action: t.deleteAll, word: t.word })}
          onCancel={() => setQuestion(null)}
          onConfirm={() => confirmed(question)}
        />
      )}
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="pass-page kit-sky">
      <Header />
      <main id="main-content">{children}</main>
    </div>
  )
}

export default PassportPage
