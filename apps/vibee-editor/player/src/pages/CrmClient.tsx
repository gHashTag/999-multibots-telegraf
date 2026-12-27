import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { rememberContact } from '@/lib/crmRecent'
import { useScrollTopOnPush } from '@/lib/useScrollMemory'
import { cameFrom, isFirstEntry } from '@/lib/backTo'
import './Crm.css'
import './CrmClient.css'
import { useLanguage } from '@/hooks/useLanguage'
import { Panel } from '@/components/Crm/Panel'
import { AllRefused } from '@/components/Crm/AllRefused'
import { StoryReelPanel } from '@/components/Crm/StoryReelPanel'
import {
  coveredByNotice,
  oneFailureForAll,
} from '@/components/Crm/refusalRules'
import { crmErrorText } from '@/lib/crmErrorText'
import {
  loadClientProfile,
  loadClientPlan,
  loadDuetRuns,
  loadClientHistory,
  loadLeadContext,
  loadLeadMedia,
  startDuet,
  type ClientProfile,
  type ClientPlan,
  type DuetRun,
  type DuetStart,
  type ClientHistory,
  type LeadContext,
  type LeadMedia,
  type Reached,
} from '@/lib/crm'
import {
  KitButton,
  KitCheck,
  KitLink,
  KitSelect,
} from '@/components/Kit/controls'

/**
 * ONE CLIENT, ON ONE SCREEN.
 *
 * The owner's complaint, verbatim: every client landed in one place. This is
 * the other place -- everything the system already knows about ONE lead,
 * keyed by their Telegram id, with the way into a conversation that is only
 * about them.
 *
 * ── NOTHING IS INVENTED HERE ───────────────────────────────────────────────
 *
 * Six independent loads, six panels. A panel whose tool did not answer says
 * `crm.client.unreachable` ("unavailable") and never a zero: zeros for a server that did not
 * answer would read as "this client has no plan, no duets, no messages" --
 * a verdict the screen has no right to pass. The rule and its test come from
 * `Crm.tsx`; the component that enforces it is shared.
 *
 * Nothing here sends anything to the client BY ITSELF. It reads, and it
 * links to the chat where the agent proposes and the owner confirms. The one
 * exception is the start-duet control in the Duets panel, and it is built so
 * that nothing leaves the building by accident: dry run is on by default,
 * turning it off demands a second, explicit confirmation, and the server
 * refuses anybody but the owner -- the screen shows that refusal verbatim
 * instead of guessing the role.
 */

const empty = <T,>(): Reached<T> => ({ reachable: true, data: null })

/** Allowed by the tool: 1..8 turns, 4 when nothing is said. */
const DUET_TURNS = [1, 2, 3, 4, 5, 6, 7, 8] as const
const DUET_TURNS_DEFAULT = 4

/** `2026-09-13T10:00:00Z` -> `13.09 10:00`; anything unparseable is shown as is. */
function when(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${dd}.${mm} ${hh}:${mi}`
}

const mark = (yes: boolean) => (yes ? '✓' : '—')

export default function CrmClientPage() {
  const { t, lang } = useLanguage()
  const { clientId = '' } = useParams<{ clientId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Reached<ClientProfile>>(empty)
  const [plan, setPlan] = useState<Reached<ClientPlan>>(empty)
  const [duets, setDuets] = useState<Reached<DuetRun[]>>(empty)
  const [history, setHistory] = useState<Reached<ClientHistory>>(empty)
  const [context, setContext] = useState<Reached<LeadContext>>(empty)
  const [media, setMedia] = useState<Reached<LeadMedia[]>>(empty)
  const [busy, setBusy] = useState(false)
  // Opened = recent: the contacts list offers this person back first.
  useEffect(() => rememberContact(clientId), [clientId])
  // Opened from a list scrolled far down: start at the name, not mid-card.
  useScrollTopOnPush(clientId)

  // The start-duet control. `confirming` is the inline step between a click
  // with dry run OFF and the call that sends real messages.
  const [duetTurns, setDuetTurns] = useState(DUET_TURNS_DEFAULT)
  const [duetDry, setDuetDry] = useState(true)
  const [duetConfirming, setDuetConfirming] = useState(false)
  const [duetBusy, setDuetBusy] = useState(false)
  const [duetResult, setDuetResult] = useState<Reached<DuetStart> | null>(null)

  const reloads = useRef(0)
  const reload = useCallback(async () => {
    if (!clientId) return
    setBusy(true)
    // Six independent panels, each drawn as its read answers. They were
    // read in parallel but drawn together, after the slowest -- the name
    // and the messages waited for the media list (CRM mobile loop, tick 7).
    // Drawn one by one, a late answer for the LAST client could land on
    // this one: only the newest reload may draw.
    const mine = ++reloads.current
    const land =
      <T,>(set: (v: T) => void) =>
      (v: T) => {
        if (reloads.current === mine) set(v)
      }
    await Promise.all([
      loadClientProfile(clientId).then(land(setProfile)),
      loadClientPlan(clientId).then(land(setPlan)),
      loadDuetRuns(clientId).then(land(setDuets)),
      loadClientHistory(clientId).then(land(setHistory)),
      loadLeadContext(clientId).then(land(setContext)),
      loadLeadMedia(clientId).then(land(setMedia)),
    ])
    if (reloads.current === mine) setBusy(false)
  }, [clientId])

  useEffect(() => {
    void reload()
  }, [reload])

  /**
   * The only thing on this screen that can reach the client. Runs the tool
   * and then RE-READS the Duets panel rather than inventing a row: the run's
   * state is the server's to tell.
   */
  const runDuet = async (dryRun: boolean) => {
    setDuetConfirming(false)
    setDuetBusy(true)
    const r = await startDuet(clientId, duetTurns, dryRun)
    setDuetResult(r)
    setDuetBusy(false)
    if (r.data?.started) setDuets(await loadDuetRuns(clientId))
  }

  const onStartDuet = () => {
    // A dry run sends nothing, so it needs no second question. Turning dry
    // run off does: real Telegram messages will go to this client.
    if (duetDry) void runDuet(true)
    else setDuetConfirming(true)
  }

  /**
   * The unreachable wording for THIS screen is the short one -- the
   * `crm.client.unreachable` key -- so the shared panel is given a state whose error carries no server
   * text; the key itself is the message.
   */
  const unreachable = (state: Reached<unknown>) =>
    state.reachable
      ? state
      : { reachable: false, error: t('crm.client.unreachable') }

  /*
   * ONE FACT, NOT SIX COPIES -- THE SAME RULE THE CLIENT LIST GOT YESTERDAY.
   *
   * It was applied there and not here, which is exactly the half-done remedy
   * this file's neighbours keep being caught by. Six panels, six identical
   * lines, and nothing saying what to do about it.
   *
   * The reason is read from the RAW states, not from the wrapped ones: this
   * screen replaces the server's words with one short key for its panels, and
   * a notice built on that could never tell a refused session (401) from a
   * broken server. The panels keep their short wording; the decision keeps
   * the truth.
   */
  const noticeFailure = oneFailureForAll([
    profile,
    plan,
    duets,
    history,
    context,
    media,
  ])
  const noticeReason = noticeFailure
    ? String(noticeFailure.error ?? '').trim()
    : null
  const quiet = (state: Reached<unknown>) =>
    coveredByNotice(
      state.reachable ? state : { reachable: false, error: state.error },
      noticeReason
    )

  const p = profile.data
  const pl = plan.data
  const du = duets.data
  const hi = history.data
  const ctx = context.data
  const me = media.data

  const displayName = ctx?.name || p?.client || clientId
  const percent =
    pl && pl.total > 0 ? Math.round((pl.done / pl.total) * 100) : 0

  return (
    <div className="crm crm-client">
      <header className="crm__top">
        <div className="crm-client__head">
          {/*
            BACK IS BACK. The crumb went to /crm -- the work section, with
            the search and filter the owner came from gone. Inside the app it
            now steps back in history, the same as Telegram's own Back button,
            and the list returns as it was left (?tab=, ?who=, ?q=). Opened
            straight from a link, there is nothing to step back to: it goes
            to the contacts, where this card lives.
          */}
          <Link
            to="/crm?tab=contacts"
            className="crm-client__crumb"
            onClick={e => {
              if (isFirstEntry(location)) return
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              navigate(-1)
            }}
          >
            ← {t('crm.client.back')}
          </Link>
          <h2>
            {t('crm.client.title', { id: displayName })}
            {ctx?.username ? (
              <span className="crm__muted"> @{ctx.username}</span>
            ) : null}
          </h2>
        </div>
        <KitButton own onClick={() => void reload()} disabled={busy}>
          {busy ? t('crm.refreshing') : t('crm.refresh')}
        </KitButton>
      </header>

      {noticeFailure ? (
        <AllRefused reason={crmErrorText(noticeFailure, lang, t)} />
      ) : null}

      <Panel
        title={t('crm.client.profile.title')}
        state={unreachable(profile)}
        quiet={quiet(profile)}
      >
        {p && (
          <>
            <dl className="crm__stats crm-client__marks">
              <div>
                <dt>{t('crm.client.profile.profile')}</dt>
                <dd data-mark={p.hasProfile ? 'yes' : 'no'}>
                  {mark(p.hasProfile)}
                </dd>
              </div>
              <div>
                <dt>{t('crm.client.profile.soul')}</dt>
                <dd data-mark={p.hasSoul ? 'yes' : 'no'}>{mark(p.hasSoul)}</dd>
              </div>
              <div>
                <dt>{t('crm.client.profile.skills')}</dt>
                <dd data-mark={p.skills.length > 0 ? 'yes' : 'no'}>
                  {p.skills.length > 0 ? p.skills.length : '—'}
                </dd>
              </div>
            </dl>
            {p.skills.length > 0 ? (
              <ul className="crm-client__chips">
                {p.skills.map(s => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : null}
            {p.updatedAt ? (
              <p className="crm__counts">
                {t('crm.client.profile.updated')} {when(p.updatedAt)}
              </p>
            ) : null}
          </>
        )}
      </Panel>

      <Panel
        title={t('crm.client.plan.title')}
        state={unreachable(plan)}
        quiet={quiet(plan)}
      >
        {pl &&
          (pl.total === 0 ? (
            <p className="crm__empty">{t('crm.client.empty')}</p>
          ) : (
            <>
              <p className="crm__counts">
                {t('crm.client.plan.progress', {
                  done: pl.done,
                  total: pl.total,
                })}
              </p>
              <div
                className="crm-client__bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={pl.total}
                aria-valuenow={pl.done}
              >
                <span style={{ width: `${percent}%` }} />
              </div>
              <ul className="crm__list crm-client__goals">
                {pl.goals.map(g => (
                  <li key={g.id} className="crm__row">
                    <div className="crm__who">
                      <span>{g.title}</span>
                      <span className="crm__stage">
                        {g.done}/{g.total}
                      </span>
                    </div>
                    {g.intent ? <p className="crm__why">{g.intent}</p> : null}
                  </li>
                ))}
              </ul>
            </>
          ))}
      </Panel>

      <StoryReelPanel clientId={clientId} noticeReason={noticeReason} />

      <Panel
        title={t('crm.client.duets.title')}
        state={unreachable(duets)}
        quiet={quiet(duets)}
      >
        <div className="crm-client__duet-start">
          <label>
            {t('crm.client.duets.turns')}{' '}
            <KitSelect
              own
              value={duetTurns}
              onChange={e => setDuetTurns(Number(e.target.value))}
              disabled={duetBusy}
            >
              {DUET_TURNS.map(n => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </KitSelect>
          </label>
          <label>
            <KitCheck
              checked={duetDry}
              onChange={e => {
                setDuetDry(e.target.checked)
                setDuetConfirming(false)
              }}
              disabled={duetBusy}
            />{' '}
            {t('crm.client.duets.dry')}
          </label>
          <KitButton
            role="primary"
            own
            className="crm-client__duet-go"
            onClick={onStartDuet}
            disabled={duetBusy || duetConfirming}
          >
            {duetBusy
              ? t('crm.client.duets.starting')
              : t('crm.client.duets.start')}
          </KitButton>
        </div>
        {duetConfirming ? (
          <div className="crm-client__duet-confirm" role="alert">
            <p>{t('crm.client.duets.confirm')}</p>
            <div className="crm__acts">
              <KitButton
                role="primary"
                own
                className="crm-client__duet-yes"
                onClick={() => void runDuet(false)}
              >
                {t('crm.client.duets.confirmYes')}
              </KitButton>
              <KitButton
                own
                className="crm-client__duet-no"
                onClick={() => setDuetConfirming(false)}
              >
                {t('crm.client.duets.confirmNo')}
              </KitButton>
            </div>
          </div>
        ) : null}
        {duetResult ? (
          <p
            className={`crm__counts crm-client__duet-result${
              duetResult.data?.started ? '' : ' crm-client__duet-result--no'
            }`}
          >
            {duetResult.data
              ? duetResult.data.started
                ? t('crm.client.duets.started', {
                    id: duetResult.data.duetId ?? '?',
                    state: duetResult.data.dryRun
                      ? t('crm.client.duets.dry')
                      : t('crm.client.duets.state.running'),
                  })
                : `${t('crm.client.duets.notStarted')}: ${
                    duetResult.data.reason ?? '—'
                  }`
              : `${t('crm.client.duets.error')}: ${crmErrorText(duetResult, lang, t) || '—'}`}
          </p>
        ) : null}
        {du &&
          (du.length === 0 ? (
            <p className="crm__empty">{t('crm.client.duets.none')}</p>
          ) : (
            <ul className="crm__list">
              {du.map(r => (
                <li
                  key={r.id}
                  className={`crm__row crm-client__duet crm-client__duet--${r.state}`}
                >
                  <div className="crm__who">
                    <span>
                      {t(`crm.client.duets.state.${r.state}`)}
                      {r.dryRun ? (
                        <span className="crm__muted">
                          {' '}
                          · {t('crm.client.duets.dry')}
                        </span>
                      ) : null}
                    </span>
                    <span className="crm__stage">{when(r.startedAt)}</span>
                  </div>
                  <p className="crm__why">
                    {t('crm.client.duets.turns')} {r.turns} ·{' '}
                    {t('crm.client.duets.paid')} {r.paidCalls} ·{' '}
                    {t('crm.client.duets.media')} {r.mediaSent} ·{' '}
                    {t('crm.client.duets.violations')} {r.violations.length} ·{' '}
                    {t('crm.client.duets.voice')} {r.voiceFlags.length}
                    {r.lines < r.turns * 2 && r.state !== 'running'
                      ? ` · ${t('crm.client.duets.lines')} ${r.lines}/${r.turns * 2}`
                      : ''}
                  </p>
                  {r.error ? (
                    <p className="crm__why crm-client__duet-error">{r.error}</p>
                  ) : null}
                  {r.coverage.length > 0 ? (
                    <ul className="crm-client__chips">
                      {r.coverage.map(c => (
                        <li
                          key={c.tool}
                          className={c.fail > 0 ? 'crm-client__chip--fail' : ''}
                        >
                          {c.tool}: {c.ok}/{c.calls}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ))}
      </Panel>

      <Panel
        title={t('crm.client.touches.title')}
        state={unreachable(history)}
        quiet={quiet(history)}
      >
        {hi && (
          <>
            <p className="crm__counts">
              {t('crm.client.touches.stage')}:{' '}
              <strong>{hi.stage ? t(`crm.stage.${hi.stage}`) : '—'}</strong>
              {hi.waiting ? ` · ${t(`crm.wait.${hi.waiting}`)}` : ''}
            </p>
            {hi.touches.length === 0 ? (
              <p className="crm__empty">{t('crm.client.touches.none')}</p>
            ) : (
              <ul className="crm-client__timeline">
                {hi.touches.map((x, i) => (
                  <li key={`${x.at ?? ''}-${i}`}>
                    <span className="crm-client__time">{when(x.at)}</span>
                    {/* Kinds are the closed set from crm-touches.ts; each has
                        a key, so an unknown one shows its raw key on purpose. */}
                    <span className="crm-client__kind">
                      {t(`crm.act.${x.kind}`)}
                    </span>
                    {x.note ? (
                      <span className="crm__muted">{x.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>

      <Panel
        title={t('crm.client.media.title')}
        state={unreachable(media)}
        quiet={quiet(media)}
      >
        {me &&
          (me.length === 0 ? (
            <p className="crm__empty">{t('crm.client.media.none')}</p>
          ) : (
            <ul className="crm-client__timeline">
              {me.map(m => (
                <li key={m.id}>
                  <span className="crm-client__time">{when(m.at)}</span>
                  <span className="crm-client__kind">{m.kind}</span>
                  {m.url ? (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      className="crm-client__file"
                    >
                      {m.name || m.kind}
                    </a>
                  ) : (
                    <span>{m.name || m.kind}</span>
                  )}
                  <span className="crm__muted">
                    {m.out
                      ? t('crm.client.media.ours')
                      : t('crm.client.media.theirs')}
                  </span>
                </li>
              ))}
            </ul>
          ))}
      </Panel>

      <Panel
        title={t('crm.client.messages.title')}
        state={unreachable(context)}
        quiet={quiet(context)}
      >
        {ctx && (
          <>
            {ctx.waitingOnUs ? (
              <p className="crm__counts crm-client__waiting">
                {t('crm.client.messages.waitingOnUs')}
              </p>
            ) : null}
            {ctx.messages.length === 0 ? (
              <p className="crm__empty">{t('crm.client.messages.none')}</p>
            ) : (
              <ul className="crm-client__dm">
                {ctx.messages.map((m, i) => (
                  <li
                    key={`${m.at ?? ''}-${i}`}
                    className={m.out ? 'crm-client__dm--out' : ''}
                  >
                    <span className="crm-client__time">
                      {m.out
                        ? t('crm.client.messages.us')
                        : t('crm.client.messages.them')}
                      {m.at ? ` · ${when(m.at)}` : ''}
                    </span>
                    <p>{m.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>

      {/*
        THE PRIMARY ACTION: a conversation that is only about this client.
        Last in the page and sticky at the bottom (CRM mobile loop, tick 3):
        at the top it was 1500px away from "Last messages", the panel one
        reads right before answering. Here it sits under the thumb from the
        first screen down, and settles in place at the end.
      */}
      <KitLink
        role="primary"
        own
        to={`/crm/${clientId}/chat`}
        state={{
          ...cameFrom(`/crm/${clientId}`),
          // The chat's top row names the client at once, not after its own
          // reads (tick 7). Only a name: the id is already in the address.
          ...(displayName !== clientId ? { name: displayName } : {}),
        }}
        className="crm-client__chat"
      >
        {t('crm.client.chatButton')}
      </KitLink>

      <p className="crm__note">{t('crm.note')}</p>
    </div>
  )
}
