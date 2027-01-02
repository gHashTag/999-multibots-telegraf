/**
 * THE PAY SCREEN: ONE CLUB PERIOD, THREE WAYS TO PAY IT (owner, 2026-12-30).
 *
 * The screen offers exactly what the server can deliver:
 *
 *   Telegram Stars -- only inside Telegram, and only for a signed-in person;
 *   roubles through Robokassa -- a redirect to the provider's own page, so
 *     no card data ever passes through this app;
 *   native TON -- an address, an amount and a transfer comment, with the
 *     order polled until the chain has been read.
 *
 * USDC is NOT offered. The server settles it on its own only when
 * X402_SETTLEMENT_IMPLEMENTED is true, and it is false; offering the method
 * would take money the server cannot confirm and open nothing. The note
 * below says the reason on the screen rather than hiding it.
 *
 * Every number shown is the server's: the offer is `GET /api/course/checkout`
 * and the amount is frozen on the order row when the order is made
 * (render/src/agent/course-checkout.ts). Nothing here computes a price.
 *
 * Access is never claimed by this screen: the paid key appears in
 * `GET /api/course/checkout/order` only after the server has verified the
 * payment, so a pending order shows a waiting line, not a door.
 *
 * VISUAL LAYER (owner, 2026-12-31, PAY_PAGES_WELCOME_STYLE): the funnel wears
 * the welcome screen's own Kit -- black sky, hairlines, pill buttons, Outfit
 * and JetBrains Mono. Only look: the payment logic below is unchanged.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/hooks/useLanguage'
import { isTelegram } from '@/lib/telegram'
import {
  clubDay,
  clubStatusAtom,
  joinClubAtom,
  loadClubStatusAtom,
} from '@/atoms/club'
import {
  checkoutOffer,
  pollOrder,
  startRubOrder,
  startTonOrder,
  type CheckoutOffer,
  type TonTransfer,
} from '@/lib/checkout'
import {
  KitAnchor,
  KitButton,
  KitInput,
  KitLink,
} from '@/components/Kit/controls'
import './Pay.css'

/** The club period the offer names; 30 when the server says nothing. */
const FALLBACK_DAYS = 30 // t27-plumbing: a display default, not a price
/** How often the TON poll reads the order. */
const POLL_MS = 10_000 // t27-plumbing: a poll interval
/** The course a pay link opens when the link names none. */
const DEFAULT_ROUTE = 'club'
/** The support contact the Terms of Service name. */
const SUPPORT_EMAIL = 'reactnativeinitru@gmail.com'

export default function Pay() {
  const { t, lang } = useLanguage()
  const club = useAtomValue(clubStatusAtom)
  const joinClub = useSetAtom(joinClubAtom)
  const loadClub = useSetAtom(loadClubStatusAtom)

  const [offer, setOffer] = useState<CheckoutOffer | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [order, setOrder] = useState<string | null>(null)
  const [transfer, setTransfer] = useState<TonTransfer | null>(null)
  const [state, setState] = useState<'idle' | 'pending' | 'paid' | 'expired'>(
    'idle'
  )
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [copied, setCopied] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  const copy = async (what: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(what)
    } catch {
      setCopied(null)
    }
  }

  const params = new URLSearchParams(
    typeof window === 'undefined' ? '' : window.location.search
  )
  const route = (params.get('course') || DEFAULT_ROUTE).trim()
  const from = params.get('from') ?? undefined

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      setOffer(await checkoutOffer())
    } catch {
      setOffer(null)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [load])

  // The already-paid state reads the person's own club status from the server.
  useEffect(() => {
    void loadClub()
  }, [loadClub])

  const stopPolling = () => {
    if (timer.current) {
      clearInterval(timer.current)
      timer.current = null
    }
  }

  /** The TON poll: the key arrives only when the server has verified the pay. */
  const watch = (id: string) => {
    stopPolling()
    setState('pending')
    timer.current = setInterval(async () => {
      setNowMs(Date.now())
      const seen = await pollOrder(id).catch(() => null)
      if (!seen || !seen.ok) return
      if (seen.status === 'paid') {
        stopPolling()
        setState('paid')
      } else if (seen.status === 'expired') {
        stopPolling()
        setState('expired')
      }
    }, POLL_MS)
  }

  const payRubles = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const email = (
      new FormData(event.currentTarget).get('email') ?? ''
    ).toString()
    setBusy(true)
    setError(null)
    const made = await startRubOrder({ email, route, lang, from }).catch(
      () => ({
        ok: false as const,
        reason: 'network',
      })
    )
    setBusy(false)
    if (!made.ok) {
      setError(made.reason)
      return
    }
    // The provider's own page takes the card: this app never sees one.
    if (typeof window !== 'undefined') window.location.assign(made.url)
  }

  const payTon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const email = (
      new FormData(event.currentTarget).get('email') ?? ''
    ).toString()
    setBusy(true)
    setError(null)
    const made = await startTonOrder({ email, route, lang, from }).catch(
      () => ({
        ok: false as const,
        reason: 'network',
      })
    )
    setBusy(false)
    if (!made.ok) {
      setError(made.reason)
      return
    }
    setOrder(made.order)
    setTransfer(made.ton)
    watch(made.order)
  }

  const payStars = async () => {
    setBusy(true)
    setError(null)
    const outcome = await joinClub()
    setBusy(false)
    if (outcome === 'joined' || outcome === 'already_active') setState('paid')
    else if (outcome !== 'pending') setError(outcome)
  }

  const offerOn = offer?.on === true
  const ton = offer?.ton
  const tonOn = ton?.on === true
  const stars = club?.stars ?? offer?.stars
  const inside = isTelegram()
  // THE flag: the server says whether payments are switched on. Off is the
  // default and the page then offers nothing at all -- no Stars button, no
  // rouble form, no TON card. Turning payments on is the owner's act, not
  // this screen's.
  const payOpen = offerOn
  const days = offer?.days ?? FALLBACK_DAYS
  const alreadyPaid = club?.active === true && state !== 'paid' && !order
  const until = clubDay(club?.until, lang === 'ru' ? 'ru' : 'en')

  /** The one main action: bring the person to the email step. */
  const goToEmail = () => {
    if (typeof document === 'undefined') return
    const el = document.querySelector<HTMLInputElement>(
      '.pay__form input[name="email"]'
    )
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  return (
    <div className="pay-page kit-sky">
      <main
        className="pay"
        id="main-content"
        data-paid={alreadyPaid || state === 'paid' ? 'true' : undefined}
      >
        <div className="pay__topline">
          <KitLink to="/feed" className="pay__back">
            <ArrowLeft size={18} aria-hidden="true" />
            {t('pay.back')}
          </KitLink>
          <p className="pay__eyebrow">{t('pay.eyebrow')}</p>
        </div>

        <header className="pay__hero">
          <h1>{payOpen ? t('pay.offer_title') : t('pay.title')}</h1>
          <p className="pay__lead">
            {payOpen ? t('pay.offer_lead') : t('pay.lead')}
          </p>

          {payOpen && offer && !alreadyPaid && (
            <div className="pay__price">
              <p className="pay__price-now">{offer.rub ?? 0} ₽</p>
              <p className="pay__price-meta">
                {t('pay.price_for', { days })} ·{' '}
                {t('pay.price_or_stars', { stars: stars ?? 0 })}
              </p>
              <KitButton
                role="primary"
                own
                className="pay__hero-cta"
                disabled={busy || state === 'paid' || state === 'pending'}
                onClick={goToEmail}
              >
                {t('pay.cta_pay', { rub: offer.rub ?? 0 })}
              </KitButton>
            </div>
          )}
        </header>

        {loading && (
          <p role="status" className="pay__note">
            {t('pay.loading')}
          </p>
        )}
        {loadError && (
          <p className="pay__message is-error" role="alert">
            {t('pay.error.network')}{' '}
            <KitButton own role="link" onClick={() => void load()}>
              {t('pay.retry')}
            </KitButton>
          </p>
        )}

        {!loading && !loadError && alreadyPaid && (
          <section className="pay__state pay__state--paid" role="status">
            <CheckCircle2 size={24} aria-hidden="true" />
            <div>
              <h2>{t('pay.already_title')}</h2>
              {until && <p>{t('pay.already_until', { date: until })}</p>}
              <p>{t('pay.already_body')}</p>
              <KitLink role="primary" own className="pay__state-cta" to="/feed">
                {t('pay.open_feed')} <span aria-hidden="true">→</span>
              </KitLink>
            </div>
          </section>
        )}

        {state === 'paid' && (
          <section className="pay__message is-paid pay__state" role="status">
            <CheckCircle2 size={24} aria-hidden="true" />
            <div>
              <strong>{t('pay.paid')}</strong>
              <p>{t('pay.paid_lead')}</p>
              <KitLink role="primary" own className="pay__state-cta" to="/feed">
                {t('pay.open_feed')} <span aria-hidden="true">→</span>
              </KitLink>
            </div>
          </section>
        )}

        {!loading && !loadError && !payOpen && !alreadyPaid && (
          <p className="pay__state pay__closed" role="status">
            {t('pay.closed')}
          </p>
        )}

        {error && (
          <p className="pay__message is-error" role="alert">
            {t(`pay.error.${error}`) === `pay.error.${error}`
              ? t('pay.error.network')
              : t(`pay.error.${error}`)}
          </p>
        )}

        {payOpen && offer && !alreadyPaid && (
          <section className="pay__included" aria-labelledby="pay-included-title">
            <h2 className="pay__section-title" id="pay-included-title">
              {t('pay.included_title')}
            </h2>
            <ul className="pay__points">
              <li>
                <Check size={18} aria-hidden="true" />
                <span>{t('pay.included_all', { days })}</span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>{t('pay.included_key')}</span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>{t('pay.included_receipt')}</span>
              </li>
              <li>
                <Check size={18} aria-hidden="true" />
                <span>{t('pay.included_nocard')}</span>
              </li>
            </ul>
          </section>
        )}

        {/* STARS: the method Telegram itself takes. */}
        {payOpen && inside && (
          <section className="pay__method pay__method--stars">
            <div className="pay__method-head">
              <h2>{t('pay.stars_title')}</h2>
              <span className="pay__method-tag">Telegram</span>
            </div>
            <p>
              {t('pay.stars_desc', {
                stars: stars ?? 0,
                days: offer?.days ?? FALLBACK_DAYS,
              })}
            </p>
            <KitButton
              role="primary"
              own
              className="pay__submit"
              disabled={busy || state === 'paid'}
              onClick={() => void payStars()}
            >
              {t('pay.stars_pay')}
            </KitButton>
          </section>
        )}

        {/* ROUBLES: Robokassa's own page, signed by the server. */}
        {payOpen && (
          <section className="pay__method pay__method--rub">
            <div className="pay__method-head">
              <h2>{t('pay.rub_title')}</h2>
              <span className="pay__method-tag">{t('pay.rub_method')}</span>
            </div>
            {offerOn ? (
              <>
                <p>
                  {t('pay.rub_desc', {
                    rub: offer?.rub ?? 0,
                    rateDate: offer?.rateDate ?? '',
                  })}
                </p>
                <form onSubmit={payRubles} className="pay__form">
                  <label className="pay__field">
                    <span>{t('pay.email')}</span>
                    <KitInput
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                    <small>{t('pay.email_note')}</small>
                  </label>
                  <KitButton
                    role="primary"
                    own
                    type="submit"
                    className="pay__submit"
                    disabled={busy || state === 'paid'}
                  >
                    {busy ? t('pay.working') : t('pay.pay_rub')}
                  </KitButton>
                </form>
                <p className="pay__trust">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>{t('pay.trust')}</span>
                </p>
              </>
            ) : (
              !loading && <p className="pay__note">{t('pay.not_configured')}</p>
            )}
          </section>
        )}

        {/* TON: an address, an amount, a comment, then the poll. */}
        {payOpen && (
          <section className="pay__method pay__method--ton">
            <div className="pay__method-head">
              <h2>{t('pay.ton_title')}</h2>
              <span className="pay__method-tag">TON</span>
            </div>
            {tonOn && !transfer && (
              <>
                <p>
                  {t('pay.ton_desc', {
                    amount: ton?.amount ?? '',
                    comment: '…',
                    minutes: 60,
                  })}
                </p>
                {offerOn && (
                  <p>
                    {t('pay.ton_rate', {
                      rub: offer?.rub ?? 0,
                      rate: offer?.rate ?? 0,
                      minutes: 60,
                    })}
                  </p>
                )}
                <form onSubmit={payTon} className="pay__form">
                  <label className="pay__field">
                    <span>{t('pay.email')}</span>
                    <KitInput
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                    <small>{t('pay.email_note')}</small>
                  </label>
                  <KitButton
                    role="primary"
                    own
                    type="submit"
                    className="pay__submit"
                    disabled={busy || state === 'paid'}
                  >
                    {busy ? t('pay.working') : t('pay.pay_ton')}
                  </KitButton>
                </form>
              </>
            )}
            {!tonOn && !loading && (
              <p className="pay__note">{t('pay.ton_off')}</p>
            )}
            {transfer && (
              <dl className="pay__transfer">
                <div>
                  <dt>{t('pay.ton_address')}</dt>
                  <dd className="pay__mono">
                    {transfer.address}{' '}
                    <KitButton
                      own
                      role="link"
                      onClick={() => void copy('address', transfer.address)}
                    >
                      {copied === 'address' ? '✓' : t('pay.ton_copy')}
                    </KitButton>
                  </dd>
                </div>
                <div>
                  <dt>TON</dt>
                  <dd className="pay__mono">
                    {transfer.amount}{' '}
                    <KitButton
                      own
                      role="link"
                      onClick={() => void copy('amount', transfer.amount)}
                    >
                      {copied === 'amount' ? '✓' : t('pay.ton_copy')}
                    </KitButton>
                  </dd>
                </div>
                <div>
                  <dt>{t('pay.ton_comment')}</dt>
                  <dd className="pay__mono">
                    {transfer.comment}{' '}
                    <KitButton
                      own
                      role="link"
                      onClick={() => void copy('comment', transfer.comment)}
                    >
                      {copied === 'comment' ? '✓' : t('pay.ton_copy')}
                    </KitButton>
                  </dd>
                </div>
                <div>
                  <dt>{t('pay.ton_network')}</dt>
                  <dd className="pay__mono">{transfer.network}</dd>
                </div>
                {offerOn && offer && (
                  <div>
                    <dt>RUB</dt>
                    <dd>
                      ≈ {offer.rub} ₽ · {offer.rate} ₽/$
                    </dd>
                  </div>
                )}
                {transfer.expiresAt && (
                  <div>
                    <dt>{t('pay.ton_expires')}</dt>
                    <dd>
                      {new Date(transfer.expiresAt).toLocaleString(
                        lang === 'ru' ? 'ru-RU' : 'en-GB'
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {transfer?.link && (
              <KitAnchor
                href={transfer.link}
                role="primary"
                own
                className="pay__submit pay__ton-open"
              >
                {t('pay.ton_open')} <span aria-hidden="true">→</span>
              </KitAnchor>
            )}
            {transfer && !transfer.link && (
              <p className="pay__note">{t('pay.ton_testnet_note')}</p>
            )}
            {state === 'pending' && (
              <p role="status" className="pay__wait">
                {t('pay.pending')}
                {transfer?.expiresAt && (
                  <>
                    {' '}
                    {t('pay.ton_left', {
                      minutes: Math.max(
                        0,
                        Math.ceil(
                          (Date.parse(transfer.expiresAt) - nowMs) / 60_000
                        )
                      ),
                    })}
                  </>
                )}
              </p>
            )}
            {state === 'expired' && (
              <p className="pay__message is-error" role="alert">
                {t('pay.expired')}{' '}
                <KitButton
                  own
                  role="link"
                  onClick={() => {
                    setTransfer(null)
                    setOrder(null)
                    setState('idle')
                  }}
                >
                  {t('pay.retry')}
                </KitButton>
              </p>
            )}
          </section>
        )}

        {/* USDC: refused, and the screen says why. */}
        {payOpen && (
          <section className="pay__method is-off pay__method--usdc">
            <div className="pay__method-head">
              <h2>USDC</h2>
              <span className="pay__method-tag">{t('pay.off')}</span>
            </div>
            <p>{t('pay.usdc_note')}</p>
          </section>
        )}

        {payOpen && !alreadyPaid && (
          <section className="pay__faq" aria-labelledby="pay-faq-title">
            <h2 className="pay__section-title" id="pay-faq-title">
              {t('pay.faq_title')}
            </h2>
            <details className="pay__faq-item">
              <summary>{t('pay.faq_access_q')}</summary>
              <p>{t('pay.faq_access_a', { days })}</p>
            </details>
            <details className="pay__faq-item">
              <summary>{t('pay.faq_refund_q')}</summary>
              <p>{t('pay.faq_refund_a')}</p>
            </details>
            <details className="pay__faq-item">
              <summary>{t('pay.faq_support_q')}</summary>
              <p>
                {t('pay.faq_support_a')}{' '}
                <KitAnchor href={`mailto:${SUPPORT_EMAIL}`}>
                  {SUPPORT_EMAIL}
                </KitAnchor>
              </p>
            </details>
          </section>
        )}

        {order && <p className="pay__quiet">{order}</p>}
      </main>

      {/* Pinned to the bottom, so the one main action is always in reach. */}
      {payOpen && !loading && !loadError && (
        <nav className="pay__exits">
          {state === 'paid' || alreadyPaid ? (
            <Link className="pay__exit" to="/feed">
              {t('pay.open_feed')} <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <KitButton
              role="primary"
              own
              className="pay__exit"
              disabled={busy || state === 'pending'}
              onClick={goToEmail}
            >
              {t('pay.cta_pay', { rub: offer?.rub ?? 0 })}{' '}
              <span aria-hidden="true">→</span>
            </KitButton>
          )}
        </nav>
      )}
    </div>
  )
}
