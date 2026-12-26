/*
 * THE WELCOME ROAD ON THE PROFILE.
 *
 * Owner, 2026-09-09: value -> club -> Telegram -> SOUL.md -> ready. The six
 * steps and where the road starts live in welcomeSteps.ts as pure functions;
 * this file only draws them and talks to three atoms:
 *   - club (atoms/club.ts): price and membership from the server, one invoice;
 *   - agentTelegramConnectedAtom: flipped by <ConnectTelegram/> itself;
 *   - saveSoulAtom: the same tool the full editor uses.
 *
 * Every number on the paywall is read from /api/club/status. The screen does
 * not know the price; if the server changes it, the screen follows. What we
 * promise is only what the server does: N Stars per M days, K tokens back per
 * charge, cancel inside Telegram. No reach figures, no "first", no "best".
 *
 * No step has a "later" or a "skip" for a customer (owner, 2026-09-09,
 * evening: "until paid the profile does not open; every step is mandatory; we
 * do not move on until the step is done"). Each card has one button of ours,
 * the step itself; the only way out is Telegram's own back button.
 *
 * ADMINS CAN PASS A STEP (owner, 2026-12-25). `admin` draws one quiet button
 * under the card on every step before the last. It moves the SCREEN only:
 * nothing is marked paid, connected or written, and the server still refuses
 * whatever the skipped step would have opened.
 *
 * Look: the UI Kit (t27-ui-kit, kitTokens.ts): black, metal white, hairlines,
 * corner brackets, mono captions, pill buttons. No green and no gold.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Camera,
  FileText,
  IdCard,
  Loader2,
  MessageCircle,
  Mic,
  Smartphone,
  Sparkles,
  Star,
} from 'lucide-react'
import { isAdmin } from '@/config/admin'
import { PASSPORT_DOOR } from '@/config/serverDoors'
import { useLanguage } from '@/hooks/useLanguage'
import '@/components/Kit/kit.css'
import { rosette } from '@/components/Kit/guilloche'
import { drawingOf, starStage } from '@/components/Kit/starArt'
import { loadSoulDraft, reportRoad, type SoulDraft } from '@/lib/road'
import { uploadToS3 } from '@/lib/s3Upload'
import {
  avatarPhotosErrorAtom,
  saveAvatarPhotoAtom,
} from '@/atoms/avatarPhotos'
import { openLoginAtom } from '@/atoms/user'
import { IS_EMBED } from '@/lib/embed'
import { markEmbedSignInNeeded } from '@/lib/embedGuest'
import { agentTelegramConnectedAtom } from '@/atoms/agentTelegram'
import {
  clubBusyAtom,
  clubErrorAtom,
  clubStatusAtom,
  loadClubStatusAtom,
  joinClubAtom,
  guestEndedDate,
  type ClubBuyOutcome,
} from '@/atoms/club'
import { saveSoulAtom, soulErrorAtom, soulSavingAtom } from '@/atoms/soul'
import { cloneReadyAtom, loadCloneStatusAtom } from '@/atoms/clone'
import { ConnectTelegram } from './ConnectTelegram'
import { TelegramLoginButton } from '../Auth/TelegramLoginButton'
import {
  WELCOME_EXIT_ROUTE,
  WELCOME_STEPS,
  clubStepIsOver,
  composeSoul,
  soulHasSubstance,
  soulSeed,
  welcomeAfterClub,
  welcomeIndex,
  welcomeNext,
  welcomeStart,
  type WelcomeFacts,
  type WelcomeStep,
} from './welcomeSteps'
import { getTelegramUser } from '@/lib/telegram'
import { useNavigate } from 'react-router-dom'
import './WelcomeOnboarding.css'

interface WelcomeOnboardingProps {
  facts: WelcomeFacts
  /**
   * Start here instead of where the facts point. The one caller is the admin
   * badge: a free pass makes the club active, so the road skips the paywall
   * and there is otherwise no way to reach the till and test it (owner,
   * 2026-09-22: "я не могу в vibee_agent пройти оплату"). Nothing is skipped
   * by this -- a step is OPENED, not marked done.
   */
  startAt?: WelcomeStep
  /** This viewer is an admin: every step before the last can be passed. */
  admin?: boolean
  /** The last card was pressed. */
  onDone: () => void
}

export function WelcomeOnboarding({
  facts,
  startAt,
  admin = false,
  onDone,
}: WelcomeOnboardingProps) {
  const { t } = useLanguage()
  const [step, setStep] = useState<WelcomeStep>(
    () => startAt ?? welcomeStart(facts)
  )
  const connected = useAtomValue(agentTelegramConnectedAtom)
  const navigate = useNavigate()
  // The last card leads into the game (welcomeSteps.ts, the fast road):
  // the road is closed first, so coming back to the profile shows the profile.
  const goPassport = () => {
    onDone()
    navigate('/passport')
  }

  const goPlay = () => {
    onDone()
    navigate(WELCOME_EXIT_ROUTE)
  }

  // The connect step ends itself: ConnectTelegram flips the shared atom when
  // the code (and password) went through; the road moves on without a
  // second "next" button that would only repeat what the person just saw.
  // Derived state set during render, the React-sanctioned shape.
  if (step === 'connect' && connected === true) {
    setStep(welcomeAfterClub({ ...facts, connected: true }))
  }

  const wasOn = useRef(step)
  useEffect(() => {
    if (wasOn.current === 'connect' && step !== 'connect' && connected === true)
      reportRoad('connect', 'done')
    wasOn.current = step
  }, [step, connected])

  // Each screen says once that it was seen; a finished step says so itself.
  useEffect(() => reportRoad(step, 'seen'), [step])
  useEffect(() => {
    document.body.dataset.road = 'on'
    return () => {
      delete document.body.dataset.road
    }
  }, [])
  // Every new screen opens from its top, not from where the last one was scrolled.
  const top = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else top.current?.scrollIntoView?.({ block: 'start' })
  }, [step])
  const go = (done: WelcomeStep, to: WelcomeStep) => {
    reportRoad(done, 'done')
    setStep(to)
  }

  const total = WELCOME_STEPS.length
  const n = welcomeIndex(step)

  return (
    <section ref={top} className="welcome" data-testid="welcome-onboarding">
      <header className="welcome__top">
        <span className="welcome__step">{t('welcome.step', { n, total })}</span>
        <ol className="welcome__dots" aria-hidden="true">
          {WELCOME_STEPS.map((s, i) => (
            <li
              key={s}
              className={
                i + 1 < n
                  ? 'welcome__dot welcome__dot--past'
                  : i + 1 === n
                    ? 'welcome__dot welcome__dot--now'
                    : 'welcome__dot'
              }
            />
          ))}
        </ol>
      </header>

      {step === 'value' && (
        <StoryStep
          step="value"
          icon={<Bot aria-hidden="true" />}
          title={t('welcome.value.title')}
          lead={t('welcome.value.lead')}
          bullets={[
            t('welcome.value.dm'),
            t('welcome.value.reels'),
            t('welcome.value.plan'),
            t('welcome.value.blog'),
          ]}
          note={t('welcome.value.note')}
          onNext={() => go('value', 'how')}
          nextLabel={t('welcome.next')}
        />
      )}

      {step === 'how' && (
        <StoryStep
          step="how"
          icon={<Sparkles aria-hidden="true" />}
          title={t('welcome.how.title')}
          lead={t('welcome.how.lead')}
          bullets={[
            t('welcome.how.soul'),
            t('welcome.how.telegram'),
            t('welcome.how.tokens'),
          ]}
          note={t('welcome.how.note')}
          onNext={() => go('how', 'club')}
          nextLabel={t('welcome.next')}
        />
      )}

      {step === 'club' && (
        <ClubStep
          deliberate={startAt === 'club'}
          onJoined={() =>
            go(
              'club',
              welcomeAfterClub({ ...facts, connected: connected === true })
            )
          }
        />
      )}

      {step === 'connect' && (
        <div className="welcome__card">
          <div className="welcome__why">
            <StepArt step="connect" icon={<Smartphone aria-hidden="true" />} />
            <h2>{t('welcome.connect.title')}</h2>
            <p>{t('welcome.connect.body')}</p>
          </div>
          <ConnectTelegram />
          <p className="welcome__note">{t('welcome.connect.warn')}</p>
          <details className="welcome__more">
            <summary>{t('welcome.connect.more')}</summary>
            <ul className="welcome__consent">
              <li>{t('welcome.connect.who')}</li>
              <li>{t('welcome.connect.what')}</li>
              <li>{t('welcome.connect.why')}</li>
              <li>{t('welcome.connect.howlong')}</li>
              <li>{t('welcome.connect.off')}</li>
            </ul>
          </details>
        </div>
      )}

      {step === 'soul' && (
        <SoulStep
          onSaved={() =>
            go(
              'soul',
              welcomeAfterClub({ ...facts, connected: true, soul: true })
            )
          }
        />
      )}

      {step === 'voice' && (
        <VoiceStep
          onVoiceFound={() =>
            go('voice', facts.photo === false ? 'photo' : 'done')
          }
        />
      )}

      {step === 'photo' && <PhotoStep onSaved={() => go('photo', 'done')} />}

      {step === 'done' && (
        <div className="welcome__card welcome__card--center">
          <StepArt step="done" icon={<CheckCircle2 aria-hidden="true" />} />
          <h2>{t('welcome.done.title')}</h2>
          <p className="welcome__lead">{t('welcome.done.body')}</p>
          <ul className="welcome__bullets">
            <li>
              <MessageCircle size={18} aria-hidden="true" />
              <span>{t('welcome.done.first')}</span>
            </li>
            <li>
              <FileText size={18} aria-hidden="true" />
              <span>{t('welcome.done.soul')}</span>
            </li>
          </ul>
          <div className="welcome__actions">
            <button
              type="button"
              className="welcome__btn welcome__btn--primary"
              onClick={goPlay}
            >
              {t('welcome.done.play')}
            </button>
            <button
              type="button"
              className="welcome__btn welcome__btn--secondary"
              onClick={onDone}
            >
              {t('welcome.done.go')}
            </button>
            {PASSPORT_DOOR && isAdmin() && (
              <button
                type="button"
                className="welcome__btn welcome__btn--secondary"
                onClick={goPassport}
              >
                <IdCard size={18} aria-hidden="true" />
                {t('welcome.done.passport')}
              </button>
            )}
          </div>
        </div>
      )}

      {admin && step !== 'done' && (
        <div className="welcome__admin" data-testid="welcome-admin-pass">
          <button
            type="button"
            className="welcome__btn welcome__btn--admin"
            onClick={() => {
              reportRoad(step, 'skipped')
              setStep(welcomeNext(step))
            }}
          >
            {t('welcome.admin.pass')}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <p>{t('welcome.admin.note')}</p>
        </div>
      )}
    </section>
  )
}

/* ────────────────────────────────────────────────────────────────────────── */

/**
 * The engraving of the step, woven from its name as a passport's is from its
 * number, and gathered out of star particles by the Kit's factory. The still
 * drawing stays where the factory cannot run or less motion was asked for.
 */
function StepArt({ step, icon }: { step: WelcomeStep; icon: ReactNode }) {
  const lines = useMemo(() => rosette(`t27-${step}`), [step])
  const box = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let live = true
    void starStage().then(async stage => {
      const drawing = mark.current?.querySelector('svg')?.innerHTML
      if (!stage || !live || !box.current || !drawing) return
      box.current.append(stage.canvas)
      try {
        await stage.show(drawingOf(lines, drawing))
        if (live) setAlive(true)
      } catch {
        stage.canvas.remove()
      }
    })
    return () => {
      live = false
    }
  }, [lines])
  return (
    <div ref={box} className={alive ? 'welcome__art is-alive' : 'welcome__art'}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        {lines.map((d, i) => (
          <path key={i} d={d} style={{ opacity: 0.22 + 0.055 * i }} />
        ))}
      </svg>
      <span ref={mark}>{icon}</span>
    </div>
  )
}

function StoryStep(props: {
  step: WelcomeStep
  icon: ReactNode
  title: string
  lead: string
  bullets: string[]
  note: string
  nextLabel: string
  onNext: () => void
}) {
  return (
    <div className="welcome__card">
      <div className="welcome__why">
        <StepArt step={props.step} icon={props.icon} />
        <h2>{props.title}</h2>
        <p>{props.lead}</p>
      </div>
      <ul className="welcome__bullets">
        {props.bullets.map(b => (
          <li key={b}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <p className="welcome__note">{props.note}</p>
      <div className="welcome__actions">
        <button
          type="button"
          className="welcome__btn welcome__btn--primary"
          onClick={props.onNext}
        >
          {props.nextLabel}
        </button>
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────────────────── */

function ClubStep(props: { onJoined: () => void; deliberate?: boolean }) {
  const { t, lang } = useLanguage()
  const status = useAtomValue(clubStatusAtom)
  const busy = useAtomValue(clubBusyAtom)
  const error = useAtomValue(clubErrorAtom)
  const join = useSetAtom(joinClubAtom)
  const reloadStatus = useSetAtom(loadClubStatusAtom)
  const openLogin = useSetAtom(openLoginAtom)
  const [outcome, setOutcome] = useState<ClubBuyOutcome | null>(null)
  // The server answered the public price to nobody in particular: "Join"
  // would be refused ("a signature, an app session or an agent key is
  // required", app.t27.ai/queen 2026-09-21), and an owner or keeper -- who
  // enters free -- would be shown a price that is not theirs. Sign in first.
  const anonymous = status?.anonymous === true

  /*
   * A MEMBER IS NEVER SHOWN A PRICE (welcomeSteps.ts, `clubStepIsOver`).
   *
   * The status is not fixed while this card is on screen: signing in through
   * the widget above reloads it, and an invited person goes from "we do not
   * know you" straight to "you are already in". `welcomeStart` ran long
   * before that and cannot move the road, so without this the card simply
   * re-drew as the paywall and sold a month to somebody who had one.
   */
  const over = clubStepIsOver(status, props.deliberate)
  const onJoined = props.onJoined
  useEffect(() => {
    if (over) onJoined()
  }, [over, onJoined])

  const signIn = () => {
    if (IS_EMBED) markEmbedSignInNeeded()
    else openLogin(null)
  }

  const buy = async () => {
    setOutcome(null)
    const r = await join()
    setOutcome(r)
    if (r === 'joined' || r === 'already_active') props.onJoined()
    else reportRoad('club', 'trouble', r)
  }

  const stars = status?.stars ?? 0
  const days = status?.period_days ?? 0
  const tokens = status?.tokens_per_period ?? 0
  const share = stars > 0 && tokens > 0 ? t('welcome.club.share') : ''
  // An invited person whose pass ran out is told so above the price, instead
  // of being shown the offer as if they had never been let in.
  const guestEnded = guestEndedDate(status, lang)

  /*
   * THE SERVER DOES NOT KNOW WHO THIS IS -- SAY THAT, DO NOT SELL.
   *
   * An anonymous answer carries the public price and zeroes for everything
   * personal (atoms/club.ts). Rendered as a paywall it accuses a paid member
   * of never having paid, which is exactly what two invited people saw. A
   * person whose session lapsed needs to sign in, not to buy a second
   * membership -- and the button that would take a month's Stars must not be
   * reachable while we do not know whose Stars they are.
   */
  const unknownPerson = status?.anonymous === true

  // The effect above is already leaving this step; drawing the price for the
  // one frame in between is the whole defect in miniature.
  if (over) return null

  if (unknownPerson) {
    return (
      <div className="welcome__card">
        <div className="welcome__why">
          <StepArt step="club" icon={<Star aria-hidden="true" />} />
          <h2>{t('welcome.club.title')}</h2>
          <p>{t('welcome.club.signedOut')}</p>
        </div>
        <div className="welcome__actions">
          <TelegramLoginButton onSuccess={() => void reloadStatus()} />
          <button
            type="button"
            className="welcome__btn welcome__btn--secondary"
            onClick={() => void reloadStatus()}
          >
            {t('welcome.club.retry')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="welcome__card">
      <div className="welcome__why">
        <StepArt step="club" icon={<Star aria-hidden="true" />} />
        <h2>{t('welcome.club.title')}</h2>
        {guestEnded && (
          <p className="welcome__note" data-testid="welcome-guest-ended">
            {t('welcome.club.guestEnded', { date: guestEnded })}
          </p>
        )}
        <p>{t('welcome.club.lead')}</p>
      </div>

      {status ? (
        <div className="welcome__price" data-testid="welcome-price">
          <span className="welcome__price-badge">
            {t('welcome.club.badge')}
          </span>
          <div className="welcome__price-main">
            <span className="welcome__price-stars">
              {stars.toLocaleString('ru-RU')}
            </span>
            <Star size={22} aria-hidden="true" />
            <span className="welcome__price-period">
              {t('welcome.club.per', { days })}
            </span>
          </div>
          <ul className="welcome__bullets">
            <li>
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                {t('welcome.club.tokens', {
                  tokens: tokens.toLocaleString('ru-RU'),
                })}{' '}
                {share}
              </span>
            </li>
            <li>
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{t('welcome.club.renew')}</span>
            </li>
            <li>
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{t('welcome.club.topup')}</span>
            </li>
            <li>
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{t('welcome.club.cancel')}</span>
            </li>
          </ul>
        </div>
      ) : (
        <div className="welcome__price welcome__price--loading">
          <Loader2 size={20} className="welcome__spin" aria-hidden="true" />
          <span>{t('welcome.club.loading')}</span>
        </div>
      )}

      {anonymous && (
        <p className="welcome__note">{t('welcome.club.signInNote')}</p>
      )}
      {error && <p className="welcome__error">{error}</p>}
      {error && !status && (
        // The price request failed: say so and let the person ask again
        // instead of leaving a spinner and a disabled "0 Stars" button.
        <div className="welcome__actions">
          <button
            type="button"
            className="welcome__btn welcome__btn--secondary"
            onClick={() => void reloadStatus()}
          >
            {t('welcome.club.retry')}
          </button>
        </div>
      )}
      {outcome === 'pending' && (
        <p className="welcome__note">{t('welcome.club.pending')}</p>
      )}
      {outcome === 'unsupported' && (
        <p className="welcome__error">{t('welcome.club.unsupported')}</p>
      )}
      {outcome === 'cancelled' && (
        <p className="welcome__note">{t('welcome.club.cancelled')}</p>
      )}
      {outcome === 'failed' && !error && (
        <p className="welcome__error">{t('welcome.club.failed')}</p>
      )}

      <div className="welcome__actions">
        <button
          type="button"
          className="welcome__btn welcome__btn--primary"
          onClick={anonymous ? signIn : buy}
          disabled={busy || !status || (!anonymous && stars <= 0)}
        >
          {anonymous ? (
            t('welcome.club.signIn')
          ) : busy ? (
            <>
              <Loader2 size={18} className="welcome__spin" aria-hidden="true" />
              {t('welcome.club.going')}
            </>
          ) : stars > 0 ? (
            t('welcome.club.join', { stars: stars.toLocaleString('ru-RU') })
          ) : (
            // No price yet (still asking, or the request failed): the button
            // must not promise "0 Stars" -- app.t27.ai/t27_dev, 2026-09-13.
            t('welcome.club.loading')
          )}
        </button>
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────────────────── */

function SoulStep(props: { onSaved: () => void }) {
  const { t, lang } = useLanguage()
  const save = useSetAtom(saveSoulAtom)
  const saving = useAtomValue(soulSavingAtom)
  const error = useAtomValue(soulErrorAtom)
  // Opens with the first answer already written from the Telegram profile
  // the person arrived with (welcomeSteps.ts soulSeed): the button is live
  // at once; the other three can be refined later in the SOUL tab.
  const [answers, setAnswers] = useState(() => soulSeed(getTelegramUser()))
  const touched = useRef(new Set<string>())
  const set =
    (k: keyof typeof answers) => (e: ChangeEvent<HTMLTextAreaElement>) => {
      touched.current.add(k)
      setAnswers(a => ({ ...a, [k]: e.target.value }))
    }

  // The server writes the rest ahead from the person's own profile and channel.
  // A field they already typed in stays theirs.
  const [draft, setDraft] = useState<SoulDraft | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    void loadSoulDraft(lang).then(d => {
      if (!live) return
      setDraft(d)
      if (!d) return
      setAnswers(a => {
        const next = { ...a }
        for (const k of ['who', 'sell', 'voice', 'forbidden'] as const)
          if (d[k] && !touched.current.has(k)) next[k] = d[k]
        return next
      })
    })
    return () => {
      live = false
    }
  }, [lang])

  const submit = async () => {
    const ok = await save(composeSoul(answers))
    if (ok) props.onSaved()
    else reportRoad('soul', 'trouble', 'not_saved')
  }

  const fields: Array<{
    k: keyof typeof answers
    label: string
    hint: string
  }> = [
    {
      k: 'who',
      label: t('welcome.soul.who'),
      hint: t('welcome.soul.who.hint'),
    },
    {
      k: 'sell',
      label: t('welcome.soul.sell'),
      hint: t('welcome.soul.sell.hint'),
    },
    {
      k: 'voice',
      label: t('welcome.soul.voice'),
      hint: t('welcome.soul.voice.hint'),
    },
    {
      k: 'forbidden',
      label: t('welcome.soul.forbidden'),
      hint: t('welcome.soul.forbidden.hint'),
    },
  ]

  return (
    <div className="welcome__card">
      <div className="welcome__why">
        <StepArt step="soul" icon={<FileText aria-hidden="true" />} />
        <h2>{t('welcome.soul.title')}</h2>
        <p>{t('welcome.soul.lead')}</p>
      </div>
      <p className="welcome__drafted" role="status">
        {draft === undefined ? (
          <>
            <Loader2 size={16} className="welcome__spin" aria-hidden="true" />
            {t('welcome.soul.collecting')}
          </>
        ) : draft?.from.length ? (
          <>
            <CheckCircle2 size={16} aria-hidden="true" />
            {t('welcome.soul.drafted', {
              from: draft.from
                .map(s =>
                  s === 'channel' && draft.channel
                    ? `${t('welcome.soul.from.channel')} @${draft.channel}`
                    : t(`welcome.soul.from.${s}`)
                )
                .join(', '),
            })}
          </>
        ) : (
          t('welcome.soul.nothing')
        )}
      </p>
      {fields.map(f => (
        <label key={f.k} className="welcome__field">
          <span>{f.label}</span>
          <textarea
            rows={Math.min(8, Math.max(2, Math.ceil(answers[f.k].length / 30)))}
            value={answers[f.k]}
            onChange={set(f.k)}
            placeholder={f.hint}
          />
        </label>
      ))}
      {error && <p className="welcome__error">{error}</p>}
      <div className="welcome__actions">
        <button
          type="button"
          className="welcome__btn welcome__btn--primary"
          onClick={submit}
          disabled={saving || !soulHasSubstance(answers)}
        >
          {saving ? (
            <>
              <Loader2 size={18} className="welcome__spin" aria-hidden="true" />
              {t('welcome.soul.saving')}
            </>
          ) : (
            t('welcome.soul.save')
          )}
        </button>
      </div>
    </div>
  )
}

export default WelcomeOnboarding

/**
 * THE VOICE: THE ONE PIECE OF THE CLONE THAT LIVES IN THE BOT.
 *
 * Recording a voice needs Telegram's own recorder and the bot's wizard, which
 * already exists and already writes the voice onto the user row. Building a
 * second recorder in the browser would be a second thing to keep working, for a
 * job the bot does well.
 *
 * So this step is a door, not a form: it opens the wizard by deep link and then
 * re-asks the server. `?start=svc_voiceclone` is a real registered card -- the
 * one that leads to the voice CLONE and not to text-to-speech, which reads a
 * text aloud and makes no copy of anyone.
 */
function VoiceStep({ onVoiceFound }: { onVoiceFound: () => void }) {
  const { t } = useLanguage()
  const reload = useSetAtom(loadCloneStatusAtom)
  const ready = useAtomValue(cloneReadyAtom)
  const [waiting, setWaiting] = useState(false)

  /*
   * NOT A SKIP, AND THE NAME SAYS SO.
   *
   * Every step here is mandatory: the road moves on only when the thing is
   * done. The wizard finishes in the BOT, not in this window, so the only
   * honest signal is the server saying the voice now exists -- a button that
   * merely closed the card would be the "later" this road refuses to have.
   */
  const found = waiting && ready.voice === true
  const done = useRef(onVoiceFound)
  useEffect(() => {
    done.current = onVoiceFound
  }, [onVoiceFound])
  useEffect(() => {
    if (found) done.current()
  }, [found])
  // Back from the bot: ask again by ourselves, the button is only for the impatient.
  useEffect(() => {
    if (!waiting) return
    const again = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    const timer = window.setInterval(again, 8000)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
  }, [waiting, reload])

  const open = () => {
    setWaiting(true)
    const wa = (
      window as unknown as {
        Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } }
      }
    ).Telegram?.WebApp
    const url = 'https://t.me/t27ai_bot?start=svc_voiceclone'
    if (wa?.openTelegramLink) wa.openTelegramLink(url)
    else window.open(url, '_blank')
  }

  return (
    <div className="welcome__card">
      <div className="welcome__why">
        <StepArt step="voice" icon={<Mic aria-hidden="true" />} />
        <h2>{t('welcome.voice.title')}</h2>
        <p>{t('welcome.voice.lead')}</p>
      </div>
      <ul className="welcome__bullets">
        <li>
          <Mic size={18} aria-hidden="true" />
          <span>{t('welcome.voice.how')}</span>
        </li>
      </ul>
      <div className="welcome__actions">
        <button
          type="button"
          className="welcome__btn welcome__btn--primary"
          onClick={open}
        >
          {t('welcome.voice.open')}
        </button>
        <button
          type="button"
          className="welcome__btn welcome__btn--secondary"
          onClick={() => void reload()}
        >
          {t('welcome.voice.check')}
        </button>
      </div>
    </div>
  )
}

/**
 * THE FACE: one photo, uploaded here. It is the same avatar photo the profile
 * and the reels read (atoms/avatarPhotos.ts), so there is no second place for it.
 */
function PhotoStep({ onSaved }: { onSaved: () => void }) {
  const { t } = useLanguage()
  const save = useSetAtom(saveAvatarPhotoAtom)
  const error = useAtomValue(avatarPhotosErrorAtom)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [shown, setShown] = useState<string | null>(null)
  useEffect(
    () => () => {
      if (shown) URL.revokeObjectURL(shown)
    },
    [shown]
  )

  const take = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setShown(URL.createObjectURL(file))
    setBusy(true)
    setFailed(false)
    const url = await uploadToS3(file, file.name)
    const ok = url ? await save(url) : false
    setBusy(false)
    if (ok) return onSaved()
    setFailed(true)
    reportRoad('photo', 'trouble', url ? 'not_saved' : 'not_uploaded')
  }

  return (
    <div className="welcome__card">
      <div className="welcome__why">
        {shown ? (
          <img className="welcome__face" src={shown} alt="" />
        ) : (
          <StepArt step="photo" icon={<Camera aria-hidden="true" />} />
        )}
        <h2>{t('welcome.photo.title')}</h2>
        <p>{t('welcome.photo.lead')}</p>
      </div>
      <ul className="welcome__bullets">
        <li>
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{t('welcome.photo.how')}</span>
        </li>
        <li>
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{t('welcome.photo.own')}</span>
        </li>
      </ul>
      {failed && (
        <p className="welcome__error" role="alert">
          {error ?? t('welcome.photo.failed')}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={e => void take(e)}
      />
      <div className="welcome__actions">
        <button
          type="button"
          className="welcome__btn welcome__btn--primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? (
            <>
              <Loader2 size={18} className="welcome__spin" aria-hidden="true" />
              {t('welcome.photo.going')}
            </>
          ) : (
            t(failed ? 'welcome.photo.again' : 'welcome.photo.pick')
          )}
        </button>
      </div>
    </div>
  )
}
