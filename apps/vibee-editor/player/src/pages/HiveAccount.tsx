import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { ArrowLeft, KeyRound, RefreshCw } from 'lucide-react'
import { openLoginAtom, userAtom } from '@/atoms'
import { useLanguage } from '@/hooks/useLanguage'
import {
  addHiveKey,
  changeHiveKey,
  deleteHiveKey,
  hiveKeyError,
  loadHiveKeys,
  type HiveKey,
  type HiveKeyAccount,
} from '@/lib/hiveKeys'
import {
  KitButton,
  KitInput,
  KitLink,
  KitSelect,
} from '@/components/Kit/controls'
import './HiveAccount.css'

/** A person's own model provider keys: the agent's chat answers on them first. */
export default function HiveAccount() {
  const { lang, t } = useLanguage()
  const user = useAtomValue(userAtom)
  const openLogin = useSetAtom(openLoginAtom)
  const [account, setAccount] = useState<HiveKeyAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** The key whose delete was tapped once and waits for the second tap. */
  const [doomed, setDoomed] = useState<HiveKey['provider'] | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const request = useRef<AbortController | null>(null)
  const generation = useRef(0)

  const refresh = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError(null)
    try {
      const result = await loadHiveKeys(controller.signal)
      if (!controller.signal.aborted) setAccount(result)
    } catch (failure) {
      if (!controller.signal.aborted) {
        setAccount(null)
        setError(hiveKeyError(failure))
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    generation.current += 1
    setAccount(null)
    setBusy(false)
    setNotice(null)
    setDoomed(null)
    form.current?.reset()
    void refresh()
    return () => {
      generation.current += 1
      request.current?.abort()
    }
  }, [refresh, user?.id])

  const putKey = (key: HiveKey) =>
    setAccount(current => {
      if (!current) return null
      const rest = current.keys.filter(row => row.provider !== key.provider)
      const order = current.providers.map(row => row.id)
      return {
        ...current,
        keys: [...rest, key].sort(
          (a, b) => order.indexOf(a.provider) - order.indexOf(b.provider)
        ),
      }
    })

  const perform = async (
    operation: (signal: AbortSignal) => Promise<void>,
    success: string
  ) => {
    if (busy) return
    const epoch = generation.current
    const controller = new AbortController()
    request.current = controller
    const current = () =>
      !controller.signal.aborted && epoch === generation.current
    setBusy(true)
    setError(null)
    setNotice(null)
    setDoomed(null)
    try {
      await operation(controller.signal)
      if (current()) setNotice(success)
    } catch (failure) {
      if (current()) {
        const code = hiveKeyError(failure)
        setError(code)
        if (code === 'hiveAccount.error.signin') setAccount(null)
      }
    } finally {
      if (current()) setBusy(false)
    }
  }

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !account) return
    const elements = event.currentTarget.elements
    const provider = account.providers.find(
      row =>
        row.id === (elements.namedItem('provider') as HTMLSelectElement).value
    )
    const secretInput = elements.namedItem('apiKey') as HTMLInputElement
    const apiKey = secretInput.value.trim()
    if (!provider || !apiKey) return
    // Clear at once. No key enters component state, a URL or browser storage.
    secretInput.value = ''
    void perform(async signal => {
      const result = await addHiveKey({ provider: provider.id, apiKey }, signal)
      if (!signal.aborted) putKey(result.key)
    }, 'hiveAccount.saved')
  }

  const change = (key: HiveKey, action: 'check' | 'enable' | 'disable') =>
    void perform(
      async signal => {
        const result = await changeHiveKey(key.provider, action, signal)
        if (!signal.aborted) putKey(result.key)
      },
      action === 'check' ? 'hiveAccount.checked' : 'hiveAccount.updated'
    )

  const remove = (key: HiveKey) =>
    void perform(async signal => {
      await deleteHiveKey(key.provider, signal)
      if (!signal.aborted)
        setAccount(current =>
          current
            ? {
                ...current,
                keys: current.keys.filter(row => row.provider !== key.provider),
              }
            : null
        )
    }, 'hiveAccount.deleted')

  const label = (id: HiveKey['provider']) =>
    account?.providers.find(row => row.id === id)?.label ?? id

  const date = (value: string | null) => {
    if (!value || !Number.isFinite(Date.parse(value))) return null
    return new Date(value).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short',
    })
  }

  return (
    <main className="hive-account">
      <KitLink role="link" own to="/game" className="hive-account__back">
        <ArrowLeft size={18} aria-hidden="true" />
        {t('hiveAccount.back')}
      </KitLink>
      <header className="hive-account__heading">
        <div>
          <h1>{t('hiveAccount.title')}</h1>
          <p>{t('hiveAccount.lead')}</p>
        </div>
        <KitButton
          own
          disabled={loading || busy}
          onClick={() => void refresh()}
        >
          <RefreshCw size={18} aria-hidden="true" />
          {t('hiveAccount.refresh')}
        </KitButton>
      </header>

      {loading && <p role="status">{t('hiveAccount.loading')}</p>}
      {error && (
        <div className="hive-account__message is-error" role="alert">
          <p>{t(error)}</p>
          {error === 'hiveAccount.error.signin' ? (
            <KitButton own onClick={() => openLogin('board')}>
              {t('hiveAccount.signin')}
            </KitButton>
          ) : (
            <KitButton
              own
              disabled={busy || loading}
              onClick={() => void refresh()}
            >
              {t('hiveAccount.retry')}
            </KitButton>
          )}
        </div>
      )}
      <div role="status" aria-live="polite" className="hive-account__status">
        {busy ? t('hiveAccount.working') : notice ? t(notice) : null}
      </div>

      {account && !loading && (
        <>
          <section className="hive-account__keys" aria-labelledby="hive-keys">
            <h2 id="hive-keys">{t('hiveAccount.keys')}</h2>
            <p className="hive-account__muted">{t('hiveAccount.usedFor')}</p>
            {account.keys.length === 0 ? (
              <p className="hive-account__empty">{t('hiveAccount.empty')}</p>
            ) : (
              <ul className="hive-account__list">
                {account.keys.map(key => {
                  const name = label(key.provider)
                  const checked = date(key.checkedAt)
                  const act = (word: string) => `${t(word)}: ${name}`
                  return (
                    <li
                      key={key.provider}
                      className="hive-account__key"
                      data-provider={key.provider}
                    >
                      <div className="hive-account__key-name">
                        <strong>{name}</strong>
                        <code>••••{key.mask}</code>
                      </div>
                      <div className="hive-account__health">
                        <span className={`hive-account__state is-${key.state}`}>
                          {t(`hiveAccount.state.${key.state}`)}
                        </span>
                        <span>
                          {key.enabled
                            ? t('hiveAccount.enabled')
                            : t('hiveAccount.disabled')}
                        </span>
                        {checked && (
                          <time dateTime={key.checkedAt ?? undefined}>
                            {checked}
                          </time>
                        )}
                      </div>
                      <div className="hive-account__actions">
                        <KitButton
                          own
                          disabled={busy}
                          onClick={() => change(key, 'check')}
                          aria-label={act('hiveAccount.check')}
                        >
                          {t('hiveAccount.check')}
                        </KitButton>
                        <KitButton
                          own
                          disabled={busy}
                          onClick={() =>
                            change(key, key.enabled ? 'disable' : 'enable')
                          }
                          aria-label={act(
                            key.enabled
                              ? 'hiveAccount.disable'
                              : 'hiveAccount.enable'
                          )}
                        >
                          {t(
                            key.enabled
                              ? 'hiveAccount.disable'
                              : 'hiveAccount.enable'
                          )}
                        </KitButton>
                        <KitButton
                          own
                          disabled={busy}
                          onClick={() =>
                            doomed === key.provider
                              ? remove(key)
                              : setDoomed(key.provider)
                          }
                        >
                          {t(
                            doomed === key.provider
                              ? 'hiveAccount.deleteSure'
                              : 'hiveAccount.delete'
                          )}
                        </KitButton>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="hive-account__add" aria-labelledby="hive-add">
            <h2 id="hive-add">
              <KeyRound size={21} aria-hidden="true" />
              {t('hiveAccount.add')}
            </h2>
            <p className="hive-account__muted">{t('hiveAccount.secretNote')}</p>
            <form ref={form} onSubmit={add} autoComplete="off">
              <fieldset disabled={busy}>
                <label>
                  {t('hiveAccount.provider')}
                  <KitSelect own name="provider" required>
                    {account.providers.map(provider => (
                      <option key={provider.id} value={provider.id}>
                        {provider.label}
                      </option>
                    ))}
                  </KitSelect>
                </label>
                <label>
                  {t('hiveAccount.secret')}
                  <KitInput
                    own
                    name="apiKey"
                    type="password"
                    autoComplete="new-password"
                    data-1p-ignore=""
                    data-lpignore="true"
                    spellCheck={false}
                    autoCapitalize="none"
                    required
                  />
                </label>
                <KitButton
                  role="primary"
                  own
                  className="hive-account__primary"
                  type="submit"
                >
                  {t('hiveAccount.save')}
                </KitButton>
              </fieldset>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
