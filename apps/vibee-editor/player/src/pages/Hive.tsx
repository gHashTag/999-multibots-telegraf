import { useEffect, useState } from 'react'
import { useParams, Navigate, Link } from 'react-router-dom'
import { Header } from '@/components/Header'
import {
  HIVE_TABS,
  isHiveTab,
  loadBoard,
  loadFactory,
  loadMarks,
  loadMission,
  loadSpecs,
  loadTree,
  type Fetched,
  type HiveTab,
} from '@/lib/hive'
import './Hive.css'

/**
 * THE HIVE -- THE GAME, AS A TAB.
 *
 * Owner, 2026-09-07: "the game is https://t27.ai/#/queen", "add the game as
 * another tab with all its sub-tabs".
 *
 * The six sub-tabs are HER six, in her own menu order: comb, specs, kanban,
 * mission map, factory, technology tree. They are not invented here; renaming
 * or reordering them would mean two different vocabularies for one board, and
 * the person switching between t27.ai and this app would have to translate.
 *
 * WHAT THIS IS NOT
 *
 * It is not a copy of her 3-D scene. That is a Babylon.js application, and a
 * second implementation of it would drift from the first the day either
 * changes. This is the same data, read live, laid out to be readable on a
 * phone -- with a link out to the 3-D board for anybody who wants it.
 *
 * EACH SUB-TAB LOADS ONLY WHEN OPENED
 *
 * The spec corpus alone is 759 KB. Fetching all six on mount would spend three
 * quarters of a megabyte of somebody's mobile data on panels they may never
 * look at.
 */

const TITLES: Record<HiveTab, { name: string; blurb: string }> = {
  comb: { name: 'Соты', blurb: 'доска как поле меток' },
  specs: { name: 'Спеки', blurb: 'корпус, из которого она собрана' },
  kanban: { name: 'Канбан', blurb: 'рабочие колонки' },
  mission: { name: 'Карта', blurb: 'сектора жизненного цикла' },
  factory: { name: 'Фабрика', blurb: 'живое производство' },
  tree: { name: 'Дерево', blurb: 'граф подтверждённых знаний' },
}

/**
 * One loading state for every panel, so that "empty" and "not answered" can
 * never be confused. A panel that shows zeros while the Queen is unreachable
 * is the single worst thing a status screen can do.
 */
function useHive<T>(load: () => Promise<Fetched<T>>, key: string) {
  const [state, setState] = useState<{
    loading: boolean
    result?: Fetched<T>
  }>({ loading: true })

  useEffect(() => {
    let alive = true
    setState({ loading: true })
    load().then(r => {
      if (alive) setState({ loading: false, result: r })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state
}

function Panel<T>({
  state,
  children,
}: {
  state: { loading: boolean; result?: Fetched<T> }
  children: (data: T) => React.ReactNode
}) {
  if (state.loading) return <p className="hive-note">Спрашиваем королеву…</p>
  const r = state.result
  if (!r?.reachable || !r.data) {
    return (
      <div className="hive-down">
        <p className="hive-down__title">Королева не ответила</p>
        {/* The distinction is spelled out, not left to be inferred from a
            zero: an unreachable hive and a quiet hive look identical. */}
        <p className="hive-note">
          Это не значит, что в улье тихо — значит, что мы его сейчас не видим.
          {r?.why ? ` (${r.why})` : ''}
        </p>
      </div>
    )
  }
  return <>{children(r.data)}</>
}

function Comb() {
  const marks = useHive(loadMarks, 'marks')
  return (
    <Panel state={marks}>
      {list => (
        <ol className="hive-marks">
          {list.map((m, i) => (
            <li
              key={`${m.issue}-${i}`}
              className={`hive-mark hive-mark--${m.state}`}
            >
              <span className="hive-mark__kind">{m.kind}</span>
              <span className="hive-mark__title">{m.title}</span>
              {m.issue !== null && (
                <span className="hive-mark__id">#{m.issue}</span>
              )}
            </li>
          ))}
          {list.length === 0 && (
            <p className="hive-note">Отметок нет — сейчас на доске тихо.</p>
          )}
        </ol>
      )}
    </Panel>
  )
}

function Kanban() {
  const board = useHive(loadBoard, 'board')
  return (
    <Panel state={board}>
      {b => (
        <>
          <p className="hive-note">{b.repo}</p>
          <div className="hive-columns">
            {b.columns.map(c => (
              <section key={c.key} className="hive-column">
                <h3>
                  {c.title} <span className="hive-count">{c.count}</span>
                </h3>
                <p className="hive-note">{c.blurb}</p>
                <ul>
                  {b.cards
                    .filter(x => x.column === c.key)
                    .slice(0, 8)
                    .map(x => (
                      <li key={x.issue}>
                        <span className="hive-mark__id">#{x.issue}</span>{' '}
                        {x.title}
                      </li>
                    ))}
                </ul>
                {c.count > 8 && (
                  <p className="hive-note">…и ещё {c.count - 8}</p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </Panel>
  )
}

function Factory() {
  const f = useHive(loadFactory, 'factory')
  return (
    <Panel state={f}>
      {d => (
        <>
          <div className="hive-stats">
            <div className="hive-stat">
              <b>
                {d.bees.active}/{d.bees.capacity}
              </b>
              <span>пчёл занято</span>
            </div>
            <div className="hive-stat">
              <b>{d.swarmState}</b>
              <span>состояние роя</span>
            </div>
            {d.tickEverySeconds && (
              <div className="hive-stat">
                <b>{d.tickEverySeconds}с</b>
                <span>шаг круга</span>
              </div>
            )}
            <div className="hive-stat">
              <b>{d.skippedLastTick}</b>
              <span>пропущено в круге</span>
            </div>
          </div>
          {d.signed ? (
            <p className="hive-note">
              Литейная подписана: {d.signed.algorithm}, ключ {d.signed.keyId}
            </p>
          ) : (
            <p className="hive-note">Литейная не ответила о подписи.</p>
          )}
          {d.lastTickAt && (
            <p className="hive-note">Последний круг: {d.lastTickAt}</p>
          )}
        </>
      )}
    </Panel>
  )
}

function Tree() {
  const t = useHive(loadTree, 'tree')
  return (
    <Panel state={t}>
      {d => (
        <>
          <div className="hive-stats">
            <div className="hive-stat">
              <b>{d.summary.percentage}%</b>
              <span>изучено</span>
            </div>
            <div className="hive-stat">
              <b>{d.summary.researched}</b>
              <span>готово</span>
            </div>
            <div className="hive-stat">
              <b>{d.summary.researching}</b>
              <span>в работе</span>
            </div>
            <div className="hive-stat">
              <b>{d.summary.locked}</b>
              <span>закрыто</span>
            </div>
          </div>
          {d.layers.map(layer => {
            const nodes = d.nodes.filter(n => n.layer === layer)
            if (!nodes.length) return null
            return (
              <section key={layer} className="hive-layer">
                <h3>
                  {layer} <span className="hive-count">{nodes.length}</span>
                </h3>
                <ul>
                  {nodes.map(n => (
                    <li
                      key={n.id}
                      className={`hive-node hive-node--${n.state}`}
                    >
                      <span className="hive-node__state">{n.state}</span>
                      {n.label}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </Panel>
  )
}

function Mission() {
  const m = useHive(loadMission, 'mission')
  return (
    <Panel state={m}>
      {d => (
        <>
          <p className="hive-note">
            {d.repo} · закрытых задач: {d.closedIssues}
          </p>
          {d.rule && <blockquote className="hive-rule">{d.rule}</blockquote>}
          {d.releases.length > 0 && (
            <section className="hive-layer">
              <h3>Релизы</h3>
              <ul>
                {d.releases.map((r, i) => (
                  <li key={`${r.name}-${i}`}>
                    {r.name} <span className="hive-note">{r.at}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="hive-layer">
            <h3>
              Эпики <span className="hive-count">{d.epics.length}</span>
            </h3>
            <ul>
              {d.epics.map((e, i) => (
                <li key={`${e.title}-${i}`}>
                  {e.ring && <span className="hive-node__state">{e.ring}</span>}
                  {e.title}
                </li>
              ))}
            </ul>
            {/* The cap is stated rather than silently applied: a list that
                quietly stops at forty reads as "that is all there is". */}
            <p className="hive-note">Показаны первые 40.</p>
          </section>
        </>
      )}
    </Panel>
  )
}

function Specs() {
  const s = useHive(loadSpecs, 'specs')
  return (
    <Panel state={s}>
      {d => (
        <>
          {/* The mission, stated where the numbers are: every file generated
              from a spec instead of written by hand. */}
          <p className="hive-rule">
            Цель игры — чтобы файлы не писались руками, а порождались из
            спецификаций t27. Ниже — сколько их уже есть и в каком они
            состоянии.
          </p>
          <div className="hive-stats">
            <div className="hive-stat">
              <b>{d.specCount}</b>
              <span>спецификаций</span>
            </div>
            <div className="hive-stat">
              <b>{d.totalLines.toLocaleString('ru-RU')}</b>
              <span>строк</span>
            </div>
            <div className="hive-stat">
              <b>{d.health.ok}</b>
              <span>здоровы</span>
            </div>
            <div className="hive-stat">
              <b>{d.health.warn}</b>
              <span>с замечаниями</span>
            </div>
            <div className="hive-stat">
              <b>{d.health.fail}</b>
              <span>требуют человека</span>
            </div>
          </div>
          {d.repos.length > 0 && (
            <section className="hive-layer">
              <h3>Движки</h3>
              <ul>
                {d.repos.map(r => (
                  <li key={r.repo}>
                    {r.repo} <span className="hive-count">{r.specs}</span>
                  </li>
                ))}
              </ul>
              {/* Said plainly rather than shown as a made-up percentage. */}
              <p className="hive-note">
                Разметка «покрыто t27 / написано руками» живёт на объёмной
                доске: свести её из этих файлов честно нельзя — имена
                спецификаций и пути в репозитории не совпадают.
              </p>
            </section>
          )}
          {d.categories.length > 0 && (
            <section className="hive-layer">
              <h3>Разделы</h3>
              <ul>
                {d.categories.map(c => (
                  <li key={c.name}>
                    {c.name} <span className="hive-count">{c.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {d.featured.length > 0 && (
            <section className="hive-layer">
              <h3>Избранное</h3>
              <ul>
                {d.featured.map((f, i) => (
                  <li key={`${f.title}-${i}`}>
                    {f.category && (
                      <span className="hive-node__state">{f.category}</span>
                    )}
                    {f.title}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Panel>
  )
}

const PANELS: Record<HiveTab, () => JSX.Element> = {
  comb: Comb,
  specs: Specs,
  kanban: Kanban,
  mission: Mission,
  factory: Factory,
  tree: Tree,
}

export default function HivePage() {
  const { tab } = useParams<{ tab: string }>()
  if (!isHiveTab(tab)) return <Navigate to="/hive/comb" replace />
  const Body = PANELS[tab]

  return (
    <div className="hive-page">
      <Header />

      <nav className="hive-tabs" aria-label="Разделы улья">
        {HIVE_TABS.map(t => (
          <Link
            key={t}
            to={`/hive/${t}`}
            className={`hive-tab${t === tab ? ' hive-tab--active' : ''}`}
            aria-current={t === tab ? 'page' : undefined}
          >
            {TITLES[t].name}
          </Link>
        ))}
      </nav>

      <main className="hive-main">
        <p className="hive-blurb">{TITLES[tab].blurb}</p>
        <Body />
        {/* The 3-D board is not reimplemented here; it is one tap away. */}
        <a
          className="hive-out"
          href="https://t27.ai/#/queen"
          target="_blank"
          rel="noreferrer noopener"
        >
          Открыть объёмную доску на t27.ai →
        </a>
      </main>
    </div>
  )
}
