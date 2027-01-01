import { useCallback, useEffect, useState } from 'react'
import { useAtomValue } from 'jotai'
import { Header } from '@/components/Header'
import { TelegramLoginButton } from '@/components/Auth/TelegramLoginButton'
import { API_BASE } from '@/config'
import { userAtom } from '@/atoms/user'
import { apiFetch, type ApiError } from '@/lib/apiFetch'
import { copyText } from '@/lib/copyText'
import { isTelegram } from '@/lib/telegram'
import {
  checkMcp,
  MCP_CLIENTS,
  MCP_KEY_BLANK,
  snippetFor,
  type McpCheck,
  type McpClient,
} from '@/lib/mcpClients'
import { TOOL_GROUPS } from '../../../packages/vibee-atoms/src/agent-packages'
import * as GROUPS from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import { groupShown } from '../../../packages/vibee-atoms/src/spec/tool-groups.logic'
import { KitButton, KitCard, KitCheck } from '@/components/Kit/controls'
import { useUserLevel } from '@/hooks/useUserLevel'
import { useLanguage } from '@/hooks/useLanguage'
import './AgentHarness.css'

interface AgentKeyRow {
  key_prefix: string
  label: string | null
  created_at: string
  revoked: boolean
}

/** Field names as the server writes them. */
interface KeysReply {
  ключи?: AgentKeyRow[] // cyrillic-ok: the wire field
  ключ?: string // cyrillic-ok: the wire field
}

const BASE = API_BASE.replace(/\/$/, '')
const MCP_URL = `${BASE || window.location.origin}/mcp`
const KEYS_URL = `${BASE}/api/agent/keys`

const COPY = {
  en: {
    title: 'Connect your agent',
    lead: 'Claude, Codex, Cursor or any other MCP client works in T27 from your account: chats, clients, the feed, reels, tasks and settings.',
    keyTitle: 'Your key',
    signIn: 'Sign in with Telegram. The key will belong to your account.',
    inside: 'Open this page from the menu of the bot, so Telegram can sign it.',
    label: 'Name of the agent',
    create: 'Create a key',
    creating: 'Creating',
    once: 'Copy it now. It is shown only once, and it is already in the settings below.',
    clientTitle: 'Settings for your agent',
    terminal: 'Run in the terminal',
    file: 'Add to the file',
    copy: 'Copy',
    copied: 'Copied',
    blank: 'Create a key above and it will appear here in place of YOUR_KEY.',
    checkTitle: 'Connection',
    check: 'Check the connection',
    checking: 'Checking',
    works: 'It works',
    person: 'Account',
    tools: 'Tools',
    all: 'All tools',
    keys: 'Keys you have issued',
    none: 'No active keys.',
    revoke: 'Revoke',
    warn: 'Whoever holds the key acts as you and can spend your tokens. Do not send it in chats. Revoke it here if it leaks.',
    selected: 'Selected, press Cmd+C or Ctrl+C',
    groupsTitle: 'Only the tools you need',
    groupsLead:
      'Each group has its own address and takes the same key. Copy one group, or tick several and copy them together, for the client chosen above.',
    groupTools: 'tools',
    copyChosen: 'Copy the chosen',
    groups: {} as Record<string, readonly [string, string]>,
  },
  ru: {
    title: 'Подключите своего агента',
    lead: 'Claude, Codex, Cursor или любой другой MCP-клиент работает в T27 от вашего аккаунта: чаты, клиенты, лента, рилсы, задачи и настройки.',
    keyTitle: 'Ваш ключ',
    signIn: 'Войдите через Telegram. Ключ будет принадлежать вашему аккаунту.',
    inside: 'Откройте эту страницу из меню бота, чтобы Telegram её подписал.',
    label: 'Название агента',
    create: 'Создать ключ',
    creating: 'Создаём',
    once: 'Скопируйте сейчас. Ключ показывается один раз и уже вставлен в настройки ниже.',
    clientTitle: 'Настройки для агента',
    terminal: 'Выполните в терминале',
    file: 'Добавьте в файл',
    copy: 'Скопировать',
    copied: 'Скопировано',
    blank: 'Создайте ключ выше, и он встанет сюда вместо YOUR_KEY.',
    checkTitle: 'Подключение',
    check: 'Проверить подключение',
    checking: 'Проверяем',
    works: 'Работает',
    person: 'Аккаунт',
    tools: 'Инструменты',
    all: 'Все инструменты',
    keys: 'Выданные ключи',
    none: 'Активных ключей нет.',
    revoke: 'Отозвать',
    warn: 'Кто владеет ключом, действует от вашего имени и может тратить ваши токены. Не отправляйте его в чаты. Если ключ утёк, отзовите его здесь.',
    selected: 'Выделено, нажмите Cmd+C или Ctrl+C',
    groupsTitle: 'Только нужные инструменты',
    groupsLead:
      'У каждой группы свой адрес, ключ тот же. Скопируйте одну группу или отметьте несколько и скопируйте вместе, для клиента, выбранного выше.',
    groupTools: 'инструментов',
    copyChosen: 'Скопировать отмеченные',
    groups: {
      content: ['Контент', 'Картинки, видео, звук, музыка и рилсы.'],
      publish: ['Публикации', 'Лента, соцсети, продвижение и приглашения.'],
      clients: ['Клиенты', 'Лиды, история, предложения и подарки клиентам.'],
      sales: [
        'Настройка продаж',
        'Профили клиентов, группы, импорт и автопилот.',
      ],
      telegram: [
        'Telegram',
        'Чтение и письмо в вашем Telegram, проверка и создание ботов.',
      ],
      browser: ['Браузер', 'Ваш браузер на сервере и поиск в интернете.'],
      mail: ['Почта', 'Читать, искать и отправлять письма.'],
      plan: ['План', 'Контент-план, встречи, открытые дела и задачи команды.'],
      hive: ['Улей', 'Доска Королевы, карточки и цифры.'],
      agents: ['Агенты', 'Скиллы, SOUL, пакеты агентов и песочницы кода.'],
      t27: ['Язык t27', 'Спеки, проверки и виды корпуса t27.'],
      money: ['Деньги', 'Баланс, цены, счета и выручка.'],
      files: ['Файлы', 'Загрузить файл, найти сделанное, открыть проекты.'],
      account: ['Аккаунт', 'Кто вы, паспорт, клон и карта приложения.'],
      ops: ['Служебное', 'Фоновые задачи, команда, поломки и карта входа.'],
    } as Record<string, readonly [string, string]>,
  },
} as const

/** The tools by groups (tool-groups.t27): one address each, copied alone or together. */
export function ToolGroups({
  lang,
  admin,
  client,
  secret,
  base,
}: {
  lang: 'en' | 'ru'
  admin: boolean
  client: McpClient
  secret: string
  base: string
}) {
  const c = COPY[lang]
  const [chosen, setChosen] = useState<string[]>([])
  const [done, setDone] = useState<{ id: string; how: string } | null>(null)
  const rows = TOOL_GROUPS.filter(row => groupShown(row.admin, admin)).map(
    row => ({
      id: row.id,
      title: c.groups[row.id]?.[0] ?? row.title,
      about: c.groups[row.id]?.[1] ?? row.about,
      count: row.tools.length,
    })
  )

  const copy = async (at: string, ids: readonly string[]) => {
    const text = snippetFor(
      client,
      ids.map(id => ({
        name: GROUPS.SERVER_PREFIX + id,
        url: `${base}/${id}`,
      })),
      secret
    )
    const how = await copyText(text, null)
    setDone({ id: at, how: how === 'copied' ? c.copied : c.selected })
    setTimeout(() => setDone(null), 1800)
  }

  return (
    <section>
      <h2>{c.groupsTitle}</h2>
      <p className="pass-note">{c.groupsLead}</p>
      <div className="mcp-groups">
        {rows.map(row => (
          <KitCard
            key={row.id}
            className="mcp-group"
            data-testid={`group-${row.id}`}
          >
            <label className="mcp-group-name">
              <KitCheck
                checked={chosen.includes(row.id)}
                aria-label={row.title}
                onChange={() =>
                  setChosen(was =>
                    was.includes(row.id)
                      ? was.filter(id => id !== row.id)
                      : [...was, row.id]
                  )
                }
              />
              <strong>{row.title}</strong>
            </label>
            <p className="pass-note">{row.about}</p>
            <code>/mcp/{row.id}</code>
            <span className="pass-note">
              {c.groupTools}: {row.count}
            </span>
            <KitButton
              aria-label={`${c.copy}: ${row.title}`}
              onClick={() => void copy(row.id, [row.id])}
            >
              {done?.id === row.id ? done.how : c.copy}
            </KitButton>
          </KitCard>
        ))}
      </div>
      {chosen.length ? (
        <KitButton
          role="primary"
          className="mcp-chosen"
          onClick={() =>
            void copy(
              '*',
              rows.map(r => r.id).filter(id => chosen.includes(id))
            )
          }
        >
          {done?.id === '*' ? done.how : `${c.copyChosen} (${chosen.length})`}
        </KitButton>
      ) : null}
    </section>
  )
}

export function AgentHarnessPage() {
  const { lang } = useLanguage()
  const c = COPY[lang === 'ru' ? 'ru' : 'en']
  const user = useAtomValue(userAtom)
  const { level } = useUserLevel()
  const [label, setLabel] = useState('my-agent')
  const [keys, setKeys] = useState<AgentKeyRow[]>([])
  const [signedOut, setSignedOut] = useState(false)
  const [issued, setIssued] = useState<string | null>(null)
  const [busy, setBusy] = useState<'create' | 'check' | 'revoke' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [client, setClient] = useState(MCP_CLIENTS[0])
  const [copied, setCopied] = useState<{ id: string; how: string } | null>(null)
  const [checked, setChecked] = useState<McpCheck | null>(null)

  const failed = useCallback((e: unknown) => {
    if ((e as ApiError)?.status === 401) setSignedOut(true)
    else setError(e instanceof Error ? e.message : String(e))
  }, [])

  const load = useCallback(async () => {
    try {
      const body = await apiFetch<KeysReply>(KEYS_URL)
      setKeys(Array.isArray(body?.['ключи']) ? body['ключи'] : []) // cyrillic-ok: the server's field
      setSignedOut(false)
    } catch (e) {
      failed(e)
    }
  }, [failed])

  // Signing in on this page changes `user`, and the keys are asked for again.
  useEffect(() => {
    void load()
  }, [load, user?.id])

  const run = async (what: typeof busy, work: () => Promise<void>) => {
    setBusy(what)
    setError(null)
    try {
      await work()
    } catch (e) {
      failed(e)
    } finally {
      setBusy(null)
    }
  }

  const check = async (key: string) => setChecked(await checkMcp(MCP_URL, key))

  const create = () =>
    run('create', async () => {
      const body = await apiFetch<KeysReply>(KEYS_URL, {
        method: 'POST',
        body: JSON.stringify({ label: label.trim() || 'agent' }),
      })
      const key = String(body?.['ключ'] ?? '') // cyrillic-ok: the server's field
      if (!key) throw new Error('HTTP 200')
      setIssued(key)
      setChecked(null)
      await load()
      await check(key)
    })

  const revoke = (prefix: string) =>
    run('revoke', async () => {
      await apiFetch(`${KEYS_URL}/${encodeURIComponent(prefix)}`, {
        method: 'DELETE',
      })
      if (issued?.startsWith(prefix)) {
        setIssued(null)
        setChecked(null)
      }
      await load()
    })

  const copy = async (id: string, text: string) => {
    const how = await copyText(text, document.getElementById(`mcp-${id}`))
    setCopied({ id, how: how === 'copied' ? c.copied : c.selected })
    setTimeout(() => setCopied(null), how === 'copied' ? 1800 : 6000)
  }

  const copyButton = (id: string, text: string) => (
    <button
      type="button"
      className="pass-btn"
      onClick={() => void copy(id, text)}
    >
      {copied?.id === id ? copied.how : c.copy}
    </button>
  )

  const snippet = client.snippet(MCP_URL, issued ?? MCP_KEY_BLANK)
  const active = keys.filter(key => !key.revoked)

  return (
    <div className="pass-page kit-sky mcp-page">
      <Header />
      <main id="main-content">
        <h1>{c.title}</h1>
        <p className="mcp-lead">{c.lead}</p>

        <section className="mcp-card kit-beam">
          <h2>{c.keyTitle}</h2>
          {signedOut ? (
            <>
              <p className="pass-note">{isTelegram() ? c.inside : c.signIn}</p>
              {!isTelegram() && <TelegramLoginButton size="large" />}
            </>
          ) : issued ? (
            <>
              <div className="mcp-line">
                <code className="mcp-value" id="mcp-key" data-testid="mcp-key">
                  {issued}
                </code>
                {copyButton('key', issued)}
              </div>
              <p className="pass-note">{c.once}</p>
            </>
          ) : (
            <form
              className="mcp-line"
              onSubmit={event => {
                event.preventDefault()
                void create()
              }}
            >
              <input
                className="mcp-value"
                value={label}
                maxLength={60}
                onChange={event => setLabel(event.target.value)}
                aria-label={c.label}
              />
              <button
                type="submit"
                className="pass-btn pass-btn--main"
                disabled={!!busy}
              >
                {busy === 'create' ? c.creating : c.create}
              </button>
            </form>
          )}
          <p className="pass-note">{c.warn}</p>
          {error ? (
            <p className="pass-error" role="alert">
              {error}
            </p>
          ) : null}
        </section>

        <section>
          <h2>{c.clientTitle}</h2>
          <div className="mcp-clients" role="group" aria-label={c.clientTitle}>
            {MCP_CLIENTS.map(item => (
              <button
                key={item.id}
                type="button"
                className="pass-btn"
                aria-pressed={item.id === client.id}
                onClick={() => setClient(item)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <div className="mcp-card">
            <div className="mcp-line">
              <p className="pass-note">
                {client.where === 'terminal' ? (
                  c.terminal
                ) : (
                  <>
                    {c.file} <code>{client.where}</code>
                  </>
                )}
              </p>
              {copyButton('snippet', snippet)}
            </div>
            <pre className="mcp-code" id="mcp-snippet" tabIndex={0}>
              {snippet}
            </pre>
            {issued ? null : <p className="pass-note">{c.blank}</p>}
          </div>
        </section>

        <ToolGroups
          lang={lang === 'ru' ? 'ru' : 'en'}
          admin={level === 'admin'}
          client={client}
          secret={issued ?? MCP_KEY_BLANK}
          base={MCP_URL}
        />

        {issued ? (
          <section aria-live="polite">
            <h2>{c.checkTitle}</h2>
            <div className="mcp-card">
              {checked ? (
                <>
                  <dl className="mcp-facts">
                    <div>
                      <dt>{checked.server}</dt>
                      <dd>{c.works}</dd>
                    </div>
                    <div>
                      <dt>{c.person}</dt>
                      <dd>{checked.person}</dd>
                    </div>
                    <div>
                      <dt>{c.tools}</dt>
                      <dd data-testid="mcp-tools">{checked.tools.length}</dd>
                    </div>
                  </dl>
                  <details>
                    <summary>{c.all}</summary>
                    <p className="mcp-tools">{checked.tools.join('  ')}</p>
                  </details>
                </>
              ) : null}
              <button
                type="button"
                className="pass-btn"
                disabled={!!busy}
                onClick={() => void run('check', () => check(issued))}
              >
                {busy === 'check' ? c.checking : c.check}
              </button>
            </div>
          </section>
        ) : null}

        {signedOut ? null : (
          <section>
            <h2>{c.keys}</h2>
            {active.length ? (
              <ul className="mcp-keys">
                {active.map(key => (
                  <li key={key.key_prefix}>
                    <span>
                      <strong>{key.label || 'agent'}</strong>
                      <code>
                        {key.key_prefix}… · {key.created_at.slice(0, 10)}
                      </code>
                    </span>
                    <button
                      type="button"
                      className="pass-btn"
                      disabled={!!busy}
                      onClick={() => void revoke(key.key_prefix)}
                    >
                      {c.revoke}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pass-note">{c.none}</p>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default AgentHarnessPage
