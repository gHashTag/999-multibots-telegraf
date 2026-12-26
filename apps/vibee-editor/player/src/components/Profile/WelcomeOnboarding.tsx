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
import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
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
  const goPlay = () => {
    onDone()
    navigate(WELCOME_EXIT_ROUTE)
  }

  // The connect step ends itself: ConnectTelegram flips the shared atom when
  // the code (and password) went through; the road moves on without a
  // second "next" button that would only repeat what the person just saw.
  // Derived state set during render, the React-sanctioned shape.
  if (step === 'connect' && connected === true) {
    setStep(facts.soul ? 'done' : 'soul')
  }

  const total = WELCOME_STEPS.length
  const n = welcomeIndex(step)

  return (
    <section className="welcome" data-testid="welcome-onboarding">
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
          icon={<Bot size={32} aria-hidden="true" />}
          title={t('welcome.value.title')}
          lead={t('welcome.value.lead')}
          bullets={[
            t('welcome.value.dm'),
            t('welcome.value.reels'),
            t('welcome.value.plan'),
            t('welcome.value.blog'),
          ]}
          note={t('welcome.value.note')}
          onNext={() => setStep(welcomeNext(step))}
          nextLabel={t('welcome.next')}
        />
      )}

      {step === 'how' && (
        <StoryStep
          icon={<Sparkles size={32} aria-hidden="true" />}
          title={t('welcome.how.title')}
          lead={t('welcome.how.lead')}
          bullets={[
            t('welcome.how.soul'),
            t('welcome.how.telegram'),
            t('welcome.how.tokens'),
          ]}
          note={t('welcome.how.note')}
          onNext={() => setStep(welcomeNext(step))}
          nextLabel={t('welcome.next')}
        />
      )}

      {step === 'club' && (
        <ClubStep
          deliberate={startAt === 'club'}
          onJoined={() =>
            setStep(
              connected === true ? (facts.soul ? 'done' : 'soul') : 'connect'
            )
          }
        />
      )}

      {step === 'connect' && (
        <div className="welcome__card">
          <div className="welcome__why">
            <Smartphone size={28} aria-hidden="true" />
            <h2>{t('welcome.connect.title')}</h2>
            <p>{t('welcome.connect.body')}</p>
          </div>
          <ul className="welcome__consent">
            <li>{t('welcome.connect.who')}</li>
            <li>{t('welcome.connect.what')}</li>
            <li>{t('welcome.connect.why')}</li>
            <li>{t('welcome.connect.howlong')}</li>
            <li>{t('welcome.connect.off')}</li>
          </ul>
          <p className="welcome__warn">{t('welcome.connect.warn')}</p>
          <ConnectTelegram />
        </div>
      )}

      {step === 'soul' && <SoulStep onSaved={() => setStep('done')} />}

      {step === 'voice' && <VoiceStep onVoiceFound={() => setStep('done')} />}

      {step === 'done' && (
        <div className="welcome__card welcome__card--center">
          <CheckCircle2
            size={40}
            aria-hidden="true"
            className="welcome__done-icon"
          />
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
                onClick={() => {
                  onDone()
                  navigate('/passport')
                }}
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
            onClick={() => setStep(welcomeNext(step))}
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

function StoryStep(props: {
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
        {props.icon}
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
          <Star size={28} aria-hidden="true" />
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
        <Star size={28} aria-hidden="true" />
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
  const { t } = useLanguage()
  const save = useSetAtom(saveSoulAtom)
  const saving = useAtomValue(soulSavingAtom)
  const error = useAtomValue(soulErrorAtom)
  // Opens with the first answer already written from the Telegram profile
  // the person arrived with (welcomeSteps.ts soulSeed): the button is live
  // at once; the other three can be refined later in the SOUL tab.
  const [answers, setAnswers] = useState(() => soulSeed(getTelegramUser()))
  const set =
    (k: keyof typeof answers) => (e: ChangeEvent<HTMLTextAreaElement>) =>
      setAnswers(a => ({ ...a, [k]: e.target.value }))

  const submit = async () => {
    const ok = await save(composeSoul(answers))
    if (ok) props.onSaved()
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
        <FileText size={28} aria-hidden="true" />
        <h2>{t('welcome.soul.title')}</h2>
        <p>{t('welcome.soul.lead')}</p>
      </div>
      {fields.map(f => (
        <label key={f.k} className="welcome__field">
          <span>{f.label}</span>
          <textarea
            rows={2}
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
  if (waiting && ready.voice === true) onVoiceFound()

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
        <Mic size={28} aria-hidden="true" />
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
