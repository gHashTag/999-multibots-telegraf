/**
 * GODMODE IN THE TALK: a goal on its way to the end. The run lives on the
 * server (render src/crew/runs.ts); this card asks where it is, shows every
 * step with what the judge said about it, and carries the person's stop and
 * answer. States and their order: automation/agent-run.t27.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { KitButton, KitCard } from '@/components/Kit/controls'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import {
  AgStateDot,
  AgStatusLine,
  AgSubagentCard,
  type AgState,
} from '@/components/Kit/agent'
import { ChatAssets } from '@/components/Chat/ChatAssets'
import { CREW_LIST } from '../../../../packages/vibee-atoms/src/chat-studio'
import {
  foldWork,
  runEnded,
  type CrewEvent,
  type RunState,
  type WorkStep,
} from '../../../../packages/vibee-atoms/src/agent-run'
import { PR_PREFIX } from '../../../../packages/vibee-atoms/src/spec/crew-workshop.gen'
import { BROWSER_HAND } from '../../../../packages/vibee-atoms/src/spec/agent-run.gen'
import { askRun, openPr, seeRun, type RunView } from '@/lib/crew'
import type { Lang, StudioItem } from '@/lib/studio'
import { studioCopy } from './copy'

const EVERY_MS = 3000
/** How many repairs of the supervisor stand on the card. */
const MENDED_SEEN = 2
const nameIn = (id: string, lang: Lang) =>
  id === BROWSER_HAND
    ? studioCopy(lang).modes.web
    : (CREW_LIST.find(m => m.id === id)?.name ??
      id[0].toUpperCase() + id.slice(1))
/** The dot of the kit for each state of a run. */
const DOT: Record<RunState, AgState> = {
  acting: 'ongoing',
  checking: 'ongoing',
  waiting: 'warning',
  done: 'done',
  spent: 'error',
  failed: 'error',
  stopped: 'idle',
}
const works = (s: RunState) => s === 'acting' || s === 'checking'

const stepDot = (s: WorkStep): AgState =>
  !s.done ? 'ongoing' : s.done.ok ? 'done' : 'error'

function DiffCard({
  diff,
  lang,
}: {
  diff: ReturnType<typeof foldWork>['diffs'][number]
  lang: Lang
}) {
  const c = studioCopy(lang).run.work
  const [pr, setPr] = useState<{ url?: string; error?: string } | 'busy'>()
  const sum = (key: 'plus' | 'minus') =>
    diff.files.reduce((n, f) => n + f[key], 0)
  const done = pr === 'busy' ? undefined : pr
  return (
    <KitCard className="work-diff" data-testid="work-diff">
      <header>
        <b>{diff.repo}</b>
        <span>{c.files(diff.files.length)}</span>
        <em className="work-plus">+{sum('plus')}</em>
        <em className="work-minus">−{sum('minus')}</em>
      </header>
      <p className="studio-note">
        {diff.branch}
        {diff.commit && ` · ${diff.commit.slice(0, 12)}`}
      </p>
      <ul className="run-steps">
        {diff.files.map(f => (
          <li key={f.path}>
            <details>
              <summary>
                <span>{f.path}</span>
                <em className="work-plus">+{f.plus}</em>
                <em className="work-minus">−{f.minus}</em>
              </summary>
              <pre>
                {f.patch}
                {f.cut ? `\n${c.clipped}` : ''}
              </pre>
            </details>
          </li>
        ))}
      </ul>
      {diff.cut ? <p className="studio-note">{c.notWhole(diff.cut)}</p> : null}
      {diff.blocked ? (
        <p className="studio-note" role="status">
          {c.blocked[diff.blocked] ?? diff.blocked}
          {diff.at ? ` (${diff.at})` : ''}
        </p>
      ) : done?.url ? (
        <a href={done.url} target="_blank" rel="noreferrer">
          {c.prOpen}
        </a>
      ) : (
        <KitButton
          disabled={pr === 'busy'}
          onClick={() => {
            setPr('busy')
            void openPr(
              diff.branch.slice(PR_PREFIX.length),
              diff.repo,
              diff.commit
            ).then(setPr)
          }}
        >
          {c.pr}
        </KitButton>
      )}
      {done?.error ? (
        <p className="studio-note" role="status">
          {done.error === 'not connected'
            ? c.prOff
            : (c.blocked[done.error] ?? `${c.prFailed}: ${done.error}`)}
        </p>
      ) : null}
    </KitCard>
  )
}

/**
 * WHAT THE AGENT DOES, AS IT DOES IT: one line that changes in place, every
 * step behind a press, and what was changed in the repository as a card.
 */
export function WorkLog({
  events,
  lang,
  running,
}: {
  events?: CrewEvent[]
  lang: Lang
  running: boolean
}) {
  const c = studioCopy(lang).run.work
  const { steps, diffs } = foldWork(events)
  const last = steps[steps.length - 1]
  if (!last && !diffs.length) return null
  const result = (s: WorkStep) =>
    s.done && s.kind === 'command'
      ? s.done.exit === null
        ? c.unknown
        : c.exit(s.done.exit)
      : ''
  return (
    <>
      {last ? (
        <details className="work-log" data-testid="work-log">
          <summary>
            <i>
              <AgStateDot state={running ? 'ongoing' : stepDot(last)} />
            </i>
            <b>{running ? c.kinds[last.kind] : c.title}</b>
            <span role="status">{last.what}</span>
            <em>{running ? result(last) : c.steps(steps.length)}</em>
          </summary>
          <ol className="run-steps">
            {steps.map(s => (
              <li key={s.id}>
                <details>
                  <summary>
                    <i>
                      <AgStateDot state={stepDot(s)} />
                    </i>
                    <b>{c.kinds[s.kind]}</b>
                    <span>{s.what}</span>
                    <em>{result(s)}</em>
                  </summary>
                  <pre>
                    {s.what}
                    {s.done?.cut ? `\n\n${c.earlier(s.done.cut)}` : '\n'}
                    {s.done ? `\n${s.done.tail}` : ''}
                    {s.done?.clipped ? `\n${c.clipped}` : ''}
                  </pre>
                </details>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      {diffs.map(d => (
        // One press belongs to one commit: a new commit is a new card.
        <DiffCard key={`${d.repo} ${d.commit}`} diff={d} lang={lang} />
      ))}
    </>
  )
}

export function RunCard({
  item,
  lang,
  onAgain,
}: {
  item: StudioItem
  lang: Lang
  onAgain: () => void
}) {
  const c = studioCopy(lang).run
  const nameOf = (id: string) => nameIn(id, lang)
  const web = item.mode === 'web'
  const [run, setRun] = useState<RunView | null>(null)
  const [lost, setLost] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const go = useNavigate()
  const id = item.run
  const state = run?.id === id ? run?.state : undefined

  useEffect(() => {
    if (!id || (state && !works(state))) return
    let timer = 0
    let live = true
    const look = async () => {
      const a = await seeRun(id)
      if (!live) return
      if (a.run) setRun(a.run)
      setLost(a.run ? '' : (a.error ?? ''))
      // A run this person may not see will not appear by asking again.
      if (
        a.run ? works(a.run.state) : !/^no run|only|unauth/.test(a.error ?? '')
      )
        timer = window.setTimeout(look, EVERY_MS)
    }
    timer = window.setTimeout(look, state ? EVERY_MS : 0)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [id, state])

  const press = useCallback(async (ask: Parameters<typeof askRun>[0]) => {
    setSending(true)
    const a = await askRun(ask)
    setSending(false)
    if (a.run) setRun(a.run)
    setLost(a.error ?? '')
    return Boolean(a.run)
  }, [])

  const seen = state ? run : null
  const lead = item.crew ?? 'tri'
  const say = (note: string) => c.notes[note] ?? note
  const answer = async (e: FormEvent) => {
    e.preventDefault()
    if (!seen || !text.trim() || sending) return
    if (await press({ do: 'reply', id: seen.id, text: text.trim() }))
      setText('')
  }
  const last = (seen?.steps.length ?? 0) - 1

  return (
    <KitCard
      className={`studio-card run-card${seen && works(seen.state) ? ' is-running' : ''}`}
      data-testid="run-card"
    >
      <header className="run-head">
        <CrewIcon id={web ? 'web' : 'god'} size={20} />
        <b>{studioCopy(lang).modes[web ? 'web' : 'god']}</b>
        {web ? null : <span>{nameOf(lead)}</span>}
        <span className="run-state" role="status">
          {seen ? <AgStateDot state={DOT[seen.state]} /> : null}
          {seen ? c.states[seen.state] : item.retry ? '' : c.begins}
        </span>
      </header>
      {seen?.steps.length ? (
        <ol className="run-steps">
          {seen.steps.map((s, i) => (
            <li key={i}>
              <details open={i === last && !works(seen.state)}>
                <summary>
                  {s.who === 'owner' ? null : (
                    <CrewIcon
                      id={
                        s.who === BROWSER_HAND
                          ? 'web'
                          : (CREW_LIST.find(m => m.id === s.who)?.id ?? 'tri')
                      }
                      size={16}
                    />
                  )}
                  <b>{s.who === 'owner' ? c.you : nameOf(s.who)}</b>
                  <span>{s.why || s.text.split('\n')[0]}</span>
                </summary>
                <ChatAssets text={s.text} />
              </details>
            </li>
          ))}
        </ol>
      ) : null}
      {(seen && works(seen.state)) || item.step !== undefined
        ? (seen?.state === 'acting'
            ? [{ who: seen.who, what: seen.what }, ...(seen.also ?? [])]
            : [null]
          ).map((x, i) =>
            x ? (
              <AgSubagentCard
                key={i}
                name={nameOf(x.who)}
                lineage={x.what}
                state="ongoing"
              />
            ) : (
              <AgStatusLine
                key={i}
                compact
                action={seen ? c.states.checking : c.begins}
              />
            )
          )
        : null}
      <WorkLog
        events={seen?.work}
        lang={lang}
        running={Boolean(seen && works(seen.state))}
      />
      {seen?.mended?.slice(-MENDED_SEEN).map((x, i) => (
        <p className="studio-note" key={i} title={x.why}>
          {c.mended(nameOf(x.from), nameOf(x.to))}
        </p>
      ))}
      {seen?.note || item.note || lost ? (
        <p className="studio-note">
          {say(seen?.note || item.note || (lost === 'network' ? c.lost : lost))}
        </p>
      ) : null}
      {seen?.state === 'waiting' ? (
        <form className="run-answer" onSubmit={answer}>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={c.answer}
            aria-label={c.answer}
            enterKeyHint="send"
          />
          <KitButton
            role="primary"
            type="submit"
            disabled={sending || !text.trim()}
          >
            {c.send}
          </KitButton>
        </form>
      ) : null}
      {seen?.lesson ? (
        <div className="run-lesson">
          <p>{seen.lesson}</p>
          {seen.kept ? (
            <span className="studio-note">{c.kept}</span>
          ) : (
            <KitButton
              disabled={sending}
              onClick={() => void press({ do: 'keep', id: seen.id })}
            >
              {c.keep}
            </KitButton>
          )}
        </div>
      ) : null}
      <div className="studio-row">
        {seen && works(seen.state) && (web || seen.who === BROWSER_HAND) ? (
          <KitButton onClick={() => go('/browser')}>{c.watch}</KitButton>
        ) : null}
        {seen && !runEnded(seen.state) ? (
          <KitButton
            disabled={sending}
            onClick={() => void press({ do: 'stop', id: seen.id })}
          >
            {c.stop}
          </KitButton>
        ) : null}
        {item.retry ||
        (seen && runEnded(seen.state) && seen.state !== 'done') ? (
          <KitButton onClick={onAgain}>{studioCopy(lang).retry}</KitButton>
        ) : null}
        {seen ? (
          <span className="studio-note">
            {c.steps(seen.steps.filter(s => s.who !== 'owner').length)}
          </span>
        ) : null}
      </div>
      <p className="studio-note">{c.law}</p>
    </KitCard>
  )
}
