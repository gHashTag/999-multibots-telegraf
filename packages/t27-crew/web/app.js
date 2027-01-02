import { t, lang } from '/words.js'
import { dustWord, sky } from '/dust.js'

const $ = id => document.getElementById(id),
  main = $('main')
document.documentElement.lang = lang
/** Everything on the page is made here, as text and never as markup: agents and strangers write these words. */
const el = (tag, p = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(p))
    if (v === false || v == null) continue
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e && !k.includes('-') && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  e.append(...kids.flat(3).filter(x => x != null && x !== false))
  return e
}
const gated = (word, i) => t(`g_${i}`)
const TABS = ['chat', 'board', 'profile']
let S = null,
  tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'chat',
  word,
  repos = null,
  polling = false
const draft = {
  mode: null,
  text: '',
  paths: '',
  checks: null,
  agent: 'any',
  kind: 'write',
  gate: '',
  answers: {},
}

const say = text => {
  $('toast').textContent = text
  clearTimeout(say.t)
  say.t = setTimeout(() => {
    $('toast').textContent = ''
  }, 5000)
}
async function press(name, body = {}, button) {
  if (button) button.disabled = true
  try {
    const r = await fetch(`/api/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-T27-Crew': '1' },
      body: JSON.stringify(body),
    })
    const j = await r.json()
    if (!r.ok) throw new Error(j.error)
    return { ok: true, result: j.result }
  } catch (e) {
    say(e.message)
    return { ok: false }
  } finally {
    if (button) button.disabled = false
    await load()
  }
}
const act = (label, name, body, p = {}) =>
  el(
    'button',
    {
      type: 'button',
      ...p,
      onclick: e =>
        press(
          name,
          typeof body === 'function' ? body() : body,
          e.currentTarget
        ),
    },
    label
  )

const chips = (name, values, now, pick, many = false) =>
  el(
    'fieldset',
    {},
    el('legend', {}, name),
    el(
      'div',
      { className: 'row' },
      values.map(([v, label]) =>
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(many ? now.includes(v) : now === v),
            onclick: () => {
              pick(v)
              draw()
            },
          },
          label
        )
      )
    )
  )

function composer() {
  const m = (draft.mode ??= S.planner ? 'goal' : 'task')
  draft.checks ??= S.checks.slice(0, 1)
  const isTask = m === 'task'
  const send = async e => {
    e.preventDefault()
    const r = isTask
      ? await press('task', {
          brief: draft.text,
          kind: draft.kind,
          agent: draft.agent,
          gate: draft.gate,
          paths:
            draft.kind === 'write'
              ? draft.paths
                  .split(',')
                  .map(x => x.trim())
                  .filter(Boolean)
              : [],
          checks: draft.kind === 'write' ? draft.checks : [],
        })
      : await press('goal', { text: draft.text })
    if (r.ok) {
      draft.text = ''
      draw()
      scrollTo(0, document.body.scrollHeight)
    }
  }
  return el(
    'form',
    { className: `card composer ${m}`, onsubmit: send },
    el(
      'div',
      { className: 'row' },
      ['goal', 'task'].map(x =>
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(m === x),
            onclick: () => {
              draft.mode = x
              draw()
            },
          },
          t(x)
        )
      )
    ),
    el('textarea', {
      id: 'what',
      value: draft.text,
      placeholder: t('what'),
      'aria-label': t('what'),
      required: true,
      oninput: e => {
        draft.text = e.target.value
      },
    }),
    isTask && [
      draft.kind === 'write' &&
        el(
          'div',
          {},
          el('label', { htmlFor: 'paths' }, t('paths')),
          el('input', {
            id: 'paths',
            value: draft.paths,
            placeholder: t('paths_hint'),
            required: true,
            autocapitalize: 'off',
            spellcheck: false,
            oninput: e => {
              draft.paths = e.target.value
            },
          })
        ),
      draft.kind === 'write' &&
        chips(
          t('checks'),
          S.checks.map(c => [c, c]),
          draft.checks,
          v => {
            draft.checks = draft.checks.includes(v)
              ? draft.checks.filter(x => x !== v)
              : [...draft.checks, v]
          },
          true
        ),
      el(
        'details',
        { 'data-open': 'more' },
        el('summary', {}, t('more')),
        el(
          'div',
          { className: 'row' },
          [
            [
              'agent',
              [['any', t('any')], ...S.agents.map(a => [a.name, a.name])],
            ],
            [
              'kind',
              [
                ['write', t('write')],
                ['read', t('read')],
              ],
            ],
            [
              'gate',
              [['', t('none')], ...S.law.gated.map((g, i) => [g, gated(g, i)])],
            ],
          ].map(([k, o]) =>
            el(
              'div',
              { style: 'flex:1 1 180px' },
              el('label', { htmlFor: `f-${k}` }, t(k)),
              el(
                'select',
                {
                  id: `f-${k}`,
                  onchange: e => {
                    draft[k] = e.target.value
                    draw()
                  },
                },
                o.map(([v, n]) =>
                  el('option', { value: v, selected: draft[k] === v }, n)
                )
              )
            )
          )
        )
      ),
    ],
    el(
      'div',
      { className: 'row apart' },
      el(
        'span',
        { className: 'muted' },
        isTask
          ? ''
          : S.planner
            ? t('plan_by', { n: S.planner })
            : t('plan_none')
      ),
      el('button', { className: 'primary', type: 'submit' }, t('send'))
    )
  )
}

const answerBox = x => {
  const id = `answer-${x.id}`
  return el(
    'form',
    {
      className: 'row',
      onsubmit: async e => {
        e.preventDefault()
        const r = await press('reply', {
          id: x.id,
          text: draft.answers[x.id] ?? '',
        })
        if (r.ok) delete draft.answers[x.id]
      },
    },
    el('input', {
      id,
      style: 'flex:1 1 200px;width:auto',
      value: draft.answers[x.id] ?? '',
      placeholder: t('answer'),
      'aria-label': t('answer'),
      oninput: e => {
        draft.answers[x.id] = e.target.value
      },
    }),
    el(
      'button',
      { className: 'primary', type: 'submit' },
      x.note?.startsWith('NEED_APPROVAL') || (x.gate && !x.attempt)
        ? t('yes')
        : t('reply')
    ),
    act(t('stop'), 'stop', { id: x.id })
  )
}
const waits = x => x.note || (x.gate ? `NEED_APPROVAL: ${x.gate}` : '')

function chat() {
  const by = new Map(S.tasks.map(x => [x.id, x])),
    last = new Map(
      S.events
        .filter(e =>
          ['ask', 'gate', 'red', 'failed', 'lost', 'conflict'].includes(e.kind)
        )
        .map(e => [e.task, e.id])
    )
  const feed = S.events
    .filter(e => e.kind !== 'added' || e.by !== 'owner')
    .map(e => {
      const x = by.get(e.task),
        name = x ? `${x.id}. ${x.title}` : ''
      if (e.kind === 'goal')
        return el(
          'li',
          { className: `say${e.by === 'owner' ? ' mine' : ''}` },
          e.text
        )
      if (e.kind === 'reply') return el('li', { className: 'say mine' }, e.text)
      if (['claim', 'submit', 'added', 'stop', 'github'].includes(e.kind))
        return el(
          'li',
          { className: 'say small' },
          e.kind === 'claim'
            ? `${e.by} ${t('e_claim')}: ${name}`
            : e.kind === 'submit'
              ? `${name}: ${t('e_submit')}`
              : e.kind === 'github'
                ? `GitHub: ${e.text}`
                : `${t(`e_${e.kind}`)}: ${name}`
        )
      return el(
        'li',
        { className: 'say' },
        el('strong', {}, `${t(`e_${e.kind}`)}${name ? `. ${name}` : ''}`),
        '\n',
        e.text.slice(0, 700),
        x?.state === 'waiting' &&
          last.get(x.id) === e.id &&
          el('div', { style: 'margin-top:10px' }, answerBox(x))
      )
    })
  for (const g of S.goals)
    if (g.state === 'planning')
      feed.push(
        el(
          'li',
          { className: 'say small' },
          `${g.text.slice(0, 80)}: ${t('planning')}`
        )
      )
  return [
    el(
      'ul',
      { className: 'feed', 'aria-live': 'polite' },
      feed.length ? feed : el('li', { className: 'muted' }, t('empty_chat'))
    ),
    composer(),
  ]
}

function board() {
  if (!S.tasks.length) return el('p', { className: 'muted' }, t('empty_board'))
  const order = [
    'waiting',
    'review',
    'working',
    'checking',
    'landing',
    'queued',
    'done',
    'stopped',
  ]
  const all = el(
    'div',
    { className: 'row apart' },
    el('span', {}, S.halted ? `${t('halted')}: ${S.halted.why}` : ''),
    S.halted ? act(t('resume'), 'resume') : act(t('halt'), 'halt')
  )
  const cards = [...S.tasks]
    .sort(
      (a, b) => order.indexOf(a.state) - order.indexOf(b.state) || b.id - a.id
    )
    .map(x =>
      el(
        'article',
        { className: 'card', 'data-task': x.id, 'data-state': x.state },
        el(
          'div',
          { className: 'row apart' },
          el('h3', {}, `${x.id}. ${x.title}`),
          el('span', { className: `state ${x.state}` }, t(x.state))
        ),
        el(
          'p',
          { className: 'muted' },
          [
            x.worker ?? (x.agent === 'any' ? t('any') : x.agent),
            x.attempt > 1 && t('attempt', { n: x.attempt }),
            x.paths.join(', '),
          ]
            .filter(Boolean)
            .join(' · ')
        ),
        x.state === 'waiting' && [el('pre', {}, waits(x)), answerBox(x)],
        x.evidence &&
          el(
            'details',
            { 'data-open': `ev${x.id}` },
            el('summary', {}, t('evidence')),
            el(
              'pre',
              {},
              x.evidence.report ??
                [
                  x.evidence.commit &&
                    `commit ${x.evidence.commit.slice(0, 12)}`,
                  ...(x.evidence.files ?? []),
                  ...(x.evidence.checks ?? []).map(
                    c => `$ ${c.cmd}\nexit ${c.exit}, ${c.ms} ms\n${c.tail}`
                  ),
                ]
                  .filter(Boolean)
                  .join('\n')
            )
          ),
        x.state === 'review' &&
          el(
            'div',
            {},
            act(
              t('accept'),
              'accept',
              { id: x.id, proof: x.evidence?.proof },
              { className: 'primary' }
            )
          ),
        ['queued', 'working', 'checking', 'review'].includes(x.state) &&
          el('div', {}, act(t('stop'), 'stop', { id: x.id }))
      )
    )
  return [all, ...cards]
}

async function poll() {
  if (polling) return
  polling = true
  try {
    for (let every = 1; S?.github.code; ) {
      await new Promise(r => setTimeout(r, every * 1000))
      const r = await press('github/poll')
      if (!r.ok || r.result.state !== 'pending') {
        if (['denied', 'expired'].includes(r.result?.state))
          say(t(r.result.state))
        break
      }
      every = r.result.every
    }
  } finally {
    polling = false
  }
}

function profile() {
  const g = S.github
  const hub =
    !g.ready && !g.login
      ? [
          el('p', { className: 'muted' }, t('gh_none')),
          el('p', {}, t('gh_app')),
        ]
      : g.code
        ? [
            el('p', { className: 'muted' }, t('enter')),
            el('p', { className: 'code' }, g.code.code),
            el(
              'div',
              { className: 'row' },
              el(
                'a',
                {
                  className: 'button primary',
                  href: g.code.url,
                  target: '_blank',
                  rel: 'noopener',
                },
                t('open_gh')
              ),
              act(t('off'), 'github/disconnect')
            ),
          ]
        : !g.login
          ? [
              el('p', { className: 'muted' }, t('gh_none')),
              el(
                'div',
                {},
                act(t('connect'), 'github/start', {}, { className: 'primary' })
              ),
            ]
          : [
              el(
                'div',
                { className: 'row apart' },
                el('strong', {}, g.login),
                act(t('off'), 'github/disconnect')
              ),
              el(
                'div',
                {},
                el('label', { htmlFor: 'repo' }, t('choose')),
                el(
                  'select',
                  {
                    id: 'repo',
                    onchange: e =>
                      press('github/choose', { repo: e.target.value }),
                  },
                  el(
                    'option',
                    { value: '', disabled: true, selected: !g.repo },
                    t('pick')
                  ),
                  [
                    ...new Set(
                      [
                        g.repo,
                        ...(repos ?? []).filter(r => r.push).map(r => r.name),
                      ].filter(Boolean)
                    ),
                  ].map(n =>
                    el('option', { value: n, selected: n === g.repo }, n)
                  )
                )
              ),
              g.repo &&
                el(
                  'div',
                  { className: 'row' },
                  el(
                    'button',
                    {
                      type: 'button',
                      onclick: async e => {
                        const r = await press(
                          'github/issues',
                          {},
                          e.currentTarget
                        )
                        if (r.ok)
                          say(
                            t('issues_done', {
                              n: r.result.made + r.result.updated,
                            })
                          )
                      },
                    },
                    t('issues')
                  ),
                  act(t('pull'), 'github/pull'),
                  g.pr &&
                    el(
                      'button',
                      {
                        type: 'button',
                        className: 'primary',
                        onclick: async e => {
                          const r = await press(
                            'github/merge',
                            {},
                            e.currentTarget
                          )
                          if (r.ok)
                            say(
                              t(`m_${r.result.state}`, {
                                n: (r.result.checks ?? []).join(', '),
                              })
                            )
                        },
                      },
                      t('merge')
                    )
                ),
              g.pr &&
                el(
                  'a',
                  {
                    href: g.pr.url,
                    target: '_blank',
                    rel: 'noopener',
                    style: 'color:inherit',
                  },
                  t('pr', { n: g.pr.number })
                ),
            ]
  if (g.login && repos === null) {
    repos = []
    press('github/repos').then(r => {
      if (r.ok) {
        repos = r.result
        draw()
      }
    })
  }
  if (!g.login) repos = null
  if (g.code) poll()
  const mark = `javascript:(()=>{open('${location.origin}/#new='+encodeURIComponent(document.title+'\\n'+location.href+'\\n\\n'+getSelection()))})()`
  const card = (name, ...kids) =>
    el('section', { className: 'card' }, el('h2', {}, name), ...kids)
  return [
    card(t('github'), hub),
    card(
      t('agents'),
      S.agents.length
        ? el(
            'ul',
            { className: 'lines' },
            S.agents.map(a =>
              el(
                'li',
                {},
                el(
                  'div',
                  {},
                  a.name,
                  el('p', { className: 'muted' }, t(a.how))
                ),
                el(
                  'span',
                  { className: `state ${a.task ? 'working' : ''}` },
                  a.task ? t('on_task', { n: a.task }) : t('free')
                )
              )
            )
          )
        : el('p', { className: 'muted' }, t('no_agents'))
    ),
    card(
      t('rules'),
      S.lessons.length
        ? el(
            'ul',
            { className: 'lines' },
            S.lessons.map(l =>
              el(
                'li',
                {},
                el(
                  'div',
                  {},
                  l.text,
                  el('p', { className: 'muted' }, t('seen', { n: l.seen }))
                ),
                act(
                  t(l.rule ? 'unmake' : 'make'),
                  'rule',
                  { id: l.id, on: !l.rule },
                  l.rule ? {} : { className: '' }
                )
              )
            )
          )
        : el('p', { className: 'muted' }, t('rules_none'))
    ),
    card(
      t('laws'),
      el(
        'ul',
        { className: 'lines' },
        [
          [t('l_once'), S.law.atOnce],
          [t('l_try'), S.law.retries],
          [t('l_branch'), S.law.branch],
          [t('l_gate'), S.law.gated.map(gated).join(', ')],
        ].map(([k, v]) =>
          el(
            'li',
            {},
            el('span', { className: 'muted' }, k),
            el('span', { style: 'flex:1 1 220px' }, String(v))
          )
        )
      )
    ),
    card(
      t('bookmark'),
      el('p', { className: 'muted' }, t('bookmark_text')),
      el(
        'div',
        {},
        el(
          'a',
          { className: 'button', href: mark, onclick: e => e.preventDefault() },
          t('bookmark_name')
        )
      )
    ),
  ]
}

/** Draws again without taking the cursor out of a field or shutting what was opened. */
function draw() {
  if (!S) return
  const a = document.activeElement,
    id = main.contains(a) ? a.id : '',
    at = id && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null
  const open = new Set(
      [...main.querySelectorAll('details[open]')].map(d => d.dataset.open)
    ),
    low = innerHeight + scrollY > document.body.scrollHeight - 80
  main.className = tab
  main.replaceChildren(
    ...[{ chat, board, profile }[tab]()].flat(9).filter(Boolean)
  )
  for (const d of main.querySelectorAll('details'))
    d.open = open.has(d.dataset.open)
  if (id) {
    const e = $(id)
    e?.focus({ preventScroll: true })
    if (at?.[0] != null)
      try {
        e.setSelectionRange(...at)
      } catch {
        /* a list has no cursor */
      }
  }
  if (tab === 'chat' && low) scrollTo(0, document.body.scrollHeight)
  const n = S.tasks.filter(x => x.state === 'waiting').length
  $('tabs').replaceChildren(
    ...TABS.map(x =>
      el(
        'button',
        {
          type: 'button',
          role: 'tab',
          id: `tab-${x}`,
          'aria-selected': String(x === tab),
          onclick: () => go(x),
        },
        x === 'board' && n ? `${t(x)} ${n}` : t(x)
      )
    )
  )
}
function go(x) {
  tab = x
  history.replaceState(null, '', `#${x}`)
  $('title').textContent = t(x)
  word(t(x))
  draw()
  scrollTo(0, x === 'chat' ? document.body.scrollHeight : 0)
}

let before = ''
async function load() {
  const r = await fetch('/api/state').catch(() => null)
  if (!r) {
    say(t('lost'))
    return false
  }
  if (r.status === 401) {
    main.className = ''
    main.replaceChildren(
      el(
        'section',
        { className: 'card' },
        el('h2', {}, t('locked')),
        el('p', {}, t('locked_text'))
      )
    )
    return false
  }
  const text = await r.text()
  if (text !== before) {
    before = text
    S = JSON.parse(text)
    draw()
  }
  return true
}

if (location.hash.startsWith('#new=')) {
  try {
    draft.text = decodeURIComponent(location.hash.slice(5)).slice(0, 6000)
  } catch {
    /* a broken link */
  }
  tab = 'chat'
}
if (await load()) {
  sky($('sky'), S.law.sky)
  word = dustWord($('word'), S.law.word)
  await document.fonts.ready
  go(tab)
  const live = new EventSource('/api/live')
  live.onmessage = load
  live.onopen = load
}
