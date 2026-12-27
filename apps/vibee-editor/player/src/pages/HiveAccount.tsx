import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { ArrowLeft, Cpu, KeyRound, RefreshCw } from 'lucide-react'
import { openLoginAtom, userAtom } from '@/atoms'
import { useLanguage } from '@/hooks/useLanguage'
import {
  addHiveKey,
  changeHiveKey,
  hiveKeyError,
  loadHiveKeys,
  loadHiveModels,
  setHiveModel,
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

/** The Queen runs at most four checks at once; a fifth would only be refused. */
const PROBE_LANES = 4
type Notice = { key: string; vars?: Record<string, string | number> }

/** `nvidia #25` -> 25; a key with its own name has no number. */
function keyNumber(key: HiveKey): number {
  const match = /^([a-z]+) #([1-9][0-9]*)$/.exec(key.label.trim())
  return match && match[1] === key.provider ? Number(match[2]) : Infinity
}

/**
 * Provider by provider in the account's order, and by number inside one:
 * nvidia #24 is followed by nvidia #25 wherever the server keeps that key.
 * Keys with their own names follow their provider's numbered keys.
 */
export function orderedKeys(account: HiveKeyAccount): HiveKey[] {
  const rank = (key: HiveKey) => {
    const index = account.providers.findIndex(row => row.id === key.provider)
    return index < 0 ? account.providers.length : index
  }
  return account.keys
    .map((key, position) => ({ key, position }))
    .sort(
      (a, b) =>
        rank(a.key) - rank(b.key) ||
        keyNumber(a.key) - keyNumber(b.key) ||
        a.position - b.position
    )
    .map(entry => entry.key)
}

export default function HiveAccount() {
  const { lang, t } = useLanguage()
  const user = useAtomValue(userAtom)
  const openLogin = useSetAtom(openLoginAtom)
  const [account, setAccount] = useState<HiveKeyAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [pending, setPending] = useState('hiveAccount.working')
  const [drafts, setDrafts] = useState<
    Partial<Record<HiveKey['provider'], string>>
  >({})
  const [catalogs, setCatalogs] = useState<
    Partial<Record<HiveKey['provider'], string[]>>
  >({})
  const catalogRequests = useRef(new Set<HiveKey['provider']>())
  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)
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
    setProgress(null)
    setDrafts({})
    setCatalogs({})
    catalogRequests.current.clear()
    form.current?.reset()
    void refresh()
    return () => {
      generation.current += 1
      request.current?.abort()
    }
  }, [refresh, user?.id])

  const replaceKey = (key: HiveKey) => {
    setAccount(current =>
      current
        ? {
            ...current,
            keys: current.keys.some(row => row.id === key.id)
              ? current.keys.map(row => (row.id === key.id ? key : row))
              : [...current.keys, key],
          }
        : null
    )
  }

  const perform = async (
    operation: (signal: AbortSignal) => Promise<Notice | void>,
    success: string,
    working = 'hiveAccount.working'
  ) => {
    if (busy) return
    const epoch = generation.current
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setPending(working)
    setError(null)
    setNotice(null)
    try {
      const outcome = await operation(controller.signal)
      if (!controller.signal.aborted && epoch === generation.current)
        setNotice(outcome || { key: success })
    } catch (failure) {
      if (!controller.signal.aborted && epoch === generation.current) {
        const code = hiveKeyError(failure)
        setError(code)
        if (
          code === 'hiveAccount.error.signin' ||
          code === 'hiveAccount.error.attribution'
        )
          setAccount(null)
      }
    } finally {
      if (!controller.signal.aborted && epoch === generation.current) {
        setBusy(false)
        setProgress(null)
      }
    }
  }

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !account) return
    const fields = new FormData(event.currentTarget)
    const provider = account.providers.find(
      row => row.id === fields.get('provider')
    )
    const secretInput = event.currentTarget.elements.namedItem(
      'apiKey'
    ) as HTMLInputElement
    const apiKey = secretInput.value.trim()
    if (!provider || !apiKey) return
    const label = String(fields.get('label') ?? '').trim()
    // Clear immediately. No secret enters component state, a URL, or browser storage.
    secretInput.value = ''
    void perform(async signal => {
      const result = await addHiveKey(
        { provider: provider.id, apiKey, label },
        signal
      )
      if (!signal.aborted) {
        replaceKey(result.key)
        form.current?.reset()
      }
    }, 'hiveAccount.saved')
  }

  const change = (key: HiveKey, action: 'probe' | 'disable' | 'enable') => {
    void perform(
      async signal => {
        const result = await changeHiveKey(key.id, action, signal)
        if (!signal.aborted) replaceKey(result.key)
      },
      action === 'probe' ? 'hiveAccount.checked' : 'hiveAccount.updated'
    )
  }

  const probeAll = () => {
    if (!account) return
    const keys = orderedKeys(account)
    void perform(async signal => {
      let next = 0
      let done = 0
      let skipped = 0
      setProgress({ done: 0, total: keys.length })
      // A key that cannot be checked right now (its one check a minute is
      // spent, the provider is busy) does not stop the others.
      const lane = async () => {
        while (next < keys.length && !signal.aborted) {
          const key = keys[next++]
          try {
            const result = await changeHiveKey(key.id, 'probe', signal)
            if (signal.aborted) return
            replaceKey(result.key)
          } catch (failure) {
            const code = hiveKeyError(failure)
            if (
              signal.aborted ||
              code === 'hiveAccount.error.signin' ||
              code === 'hiveAccount.error.attribution'
            )
              throw failure
            skipped += 1
          }
          done += 1
          setProgress({ done, total: keys.length })
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(PROBE_LANES, keys.length) }, lane)
      )
      if (skipped)
        return {
          key: 'hiveAccount.checkedSome',
          vars: { done: done - skipped, total: keys.length, skipped },
        }
    }, 'hiveAccount.checkedAll')
  }

  // Each provider the person has keys of gets its catalog once per account:
  // the dropdown lists what the provider serves, not a guess.
  const keyedProviders = account
    ? account.providers
        .filter(provider =>
          account.keys.some(key => key.provider === provider.id)
        )
        .map(provider => provider.id)
        .join(',')
    : ''
  useEffect(() => {
    if (!keyedProviders) return
    const epoch = generation.current
    const controller = new AbortController()
    for (const provider of keyedProviders.split(',') as HiveKey['provider'][]) {
      if (catalogRequests.current.has(provider)) continue
      catalogRequests.current.add(provider)
      loadHiveModels(provider, controller.signal)
        .then(catalog => {
          if (epoch === generation.current && Array.isArray(catalog?.models))
            setCatalogs(current => ({ ...current, [provider]: catalog.models }))
        })
        .catch(() => {
          // The dropdown keeps the current and default models; retry later.
          catalogRequests.current.delete(provider)
          if (epoch === generation.current)
            setCatalogs(current => ({ ...current, [provider]: [] }))
        })
    }
    return () => controller.abort()
  }, [keyedProviders])

  /** The current and default model first, then the provider's catalog. */
  const modelChoices = (provider: HiveKeyAccount['providers'][number]) => [
    ...new Set(
      [
        provider.model,
        provider.defaultModel ?? '',
        ...(catalogs[provider.id] ?? []),
      ].filter(Boolean)
    ),
  ]

  /** Whether applying `model` would change at least one key of the provider. */
  const differs = (provider: HiveKey['provider'], model: string) =>
    !!account?.keys.some(
      key => key.provider === provider && key.model !== model
    )

  const switchModel = (provider: HiveKey['provider']) => {
    if (busy || !account) return
    // The dropdown shows the provider's current model until the person picks
    // another; applying it as shown must bring the odd keys along too.
    const shown =
      drafts[provider] ??
      account.providers.find(row => row.id === provider)?.model ??
      ''
    const model = shown.trim()
    if (!model || !differs(provider, model)) return
    void perform(
      async signal => {
        const result = await setHiveModel({ provider, model }, signal)
        if (signal.aborted) return
        setAccount(result)
        setDrafts(drafted => ({ ...drafted, [provider]: undefined }))
        return {
          key: 'hiveAccount.modelSaved',
          vars: {
            model,
            n: result.keys.filter(key => key.provider === provider).length,
          },
        }
      },
      'hiveAccount.updated',
      'hiveAccount.modelChecking'
    )
  }

  const date = (value: string | null) => {
    if (!value || !Number.isFinite(Date.parse(value)))
      return t('hiveAccount.never')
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
        {progress
          ? t('hiveAccount.progress', {
              done: progress.done,
              total: progress.total,
            })
          : busy
            ? t(pending)
            : notice
              ? t(notice.key, notice.vars)
              : null}
      </div>

      {account && !loading && (
        <>
          {account.providers.some(provider =>
            account.keys.some(key => key.provider === provider.id)
          ) && (
            <section
              className="hive-account__models"
              aria-labelledby="hive-models"
            >
              <h2 id="hive-models">
                <Cpu size={21} aria-hidden="true" />
                {t('hiveAccount.models')}
              </h2>
              <p className="hive-account__muted">
                {t('hiveAccount.modelsNote')}
              </p>
              <ul className="hive-account__model-list">
                {account.providers
                  .filter(provider =>
                    account.keys.some(key => key.provider === provider.id)
                  )
                  .map(provider => {
                    const count = account.keys.filter(
                      key => key.provider === provider.id
                    ).length
                    const draft = drafts[provider.id] ?? provider.model
                    const changed =
                      draft.trim() !== '' && differs(provider.id, draft.trim())
                    return (
                      <li
                        key={provider.id}
                        className="hive-account__model"
                        data-provider={provider.id}
                      >
                        <div className="hive-account__model-name">
                          <strong>{provider.label}</strong>
                          <span>
                            {t('hiveAccount.modelCurrent', {
                              model: provider.model,
                              n: count,
                            })}
                          </span>
                          {provider.defaultModel &&
                            provider.defaultModel !== provider.model && (
                              <span>
                                {t('hiveAccount.modelDefault', {
                                  model: provider.defaultModel,
                                })}
                              </span>
                            )}
                        </div>
                        <label>
                          {t('hiveAccount.modelLabel')}
                          <KitSelect
                            own
                            name={`model-${provider.id}`}
                            value={draft}
                            disabled={busy}
                            onChange={event => {
                              const value = event.currentTarget.value
                              setDrafts(drafted => ({
                                ...drafted,
                                [provider.id]: value,
                              }))
                            }}
                          >
                            {modelChoices(provider).map(model => (
                              <option key={model} value={model}>
                                {model}
                              </option>
                            ))}
                          </KitSelect>
                          {catalogs[provider.id] === undefined ? (
                            <span className="hive-account__muted">
                              {t('hiveAccount.modelsLoading')}
                            </span>
                          ) : catalogs[provider.id]!.length === 0 ? (
                            <span className="hive-account__muted">
                              {t('hiveAccount.modelsUnavailable')}
                            </span>
                          ) : null}
                        </label>
                        <KitButton
                          role="primary"
                          own
                          className="hive-account__primary"
                          disabled={busy || !changed}
                          onClick={() => switchModel(provider.id)}
                        >
                          {t('hiveAccount.modelApply', { n: count })}
                        </KitButton>
                      </li>
                    )
                  })}
              </ul>
            </section>
          )}

          <section
            className="hive-account__attribution"
            aria-labelledby="hive-attribution"
          >
            <h2 id="hive-attribution">{t('hiveAccount.attribution')}</h2>
            <p>
              {account.attribution.github ? (
                <strong>@{account.attribution.github}</strong>
              ) : (
                t('hiveAccount.unlinked')
              )}
            </p>
            <p className="hive-account__muted">
              {t('hiveAccount.attributionNote')}
            </p>
            <dl className="hive-account__totals">
              <div>
                <dt>{t('hiveAccount.xp')}</dt>
                <dd>{account.contribution.xp.toLocaleString(lang)}</dd>
              </div>
              <div>
                <dt>{t('hiveAccount.accepted')}</dt>
                <dd>{account.contribution.accepted}</dd>
              </div>
              <div>
                <dt>{t('hiveAccount.specs')}</dt>
                <dd>{account.contribution.specs}</dd>
              </div>
              <div>
                <dt>{t('hiveAccount.hours')}</dt>
                <dd>
                  {account.contribution.hours.toLocaleString(lang, {
                    maximumFractionDigits: 1,
                  })}
                </dd>
              </div>
            </dl>
            <p className="hive-account__muted">
              {t('hiveAccount.scoring', {
                accepted: account.scoring.acceptedXp,
                spec: account.scoring.specXp,
                hour: account.scoring.hourXp,
              })}
            </p>
          </section>

          <section className="hive-account__keys" aria-labelledby="hive-keys">
            <div className="hive-account__section-heading">
              <h2 id="hive-keys">
                {t('hiveAccount.keys', { n: account.keys.length })}
              </h2>
              <KitButton
                own
                disabled={busy || account.keys.length === 0}
                onClick={probeAll}
              >
                {t('hiveAccount.probeAll')}
              </KitButton>
            </div>
            <p className="hive-account__muted">{t('hiveAccount.probeNote')}</p>
            {account.keys.length === 0 ? (
              <p className="hive-account__empty">{t('hiveAccount.empty')}</p>
            ) : (
              <ul className="hive-account__list">
                {orderedKeys(account).map(key => (
                  <li
                    key={key.id}
                    className="hive-account__key"
                    data-key-id={key.id}
                  >
                    <div className="hive-account__key-name">
                      <strong>{key.label || key.provider}</strong>
                      <span>{key.model}</span>
                      <code>
                        {/^[a-f0-9]{12}$/i.test(key.fingerprint)
                          ? key.fingerprint
                          : t('hiveAccount.fingerprintUnavailable')}
                      </code>
                    </div>
                    <div className="hive-account__health">
                      <span
                        className={`hive-account__probe is-${key.lastProbe.status}`}
                      >
                        {t(`hiveAccount.health.${key.lastProbe.status}`)}
                      </span>
                      <span>
                        {key.enabled
                          ? t('hiveAccount.enabled')
                          : t('hiveAccount.disabled')}
                      </span>
                      <time dateTime={key.lastProbe.checkedAt ?? undefined}>
                        {date(key.lastProbe.checkedAt)}
                      </time>
                    </div>
                    <div className="hive-account__key-work">
                      <strong>
                        {key.contribution.xp.toLocaleString(lang)} XP
                      </strong>
                      <span>
                        {t('hiveAccount.keyWork', {
                          n: key.contribution.accepted,
                        })}
                      </span>
                    </div>
                    <div className="hive-account__actions">
                      <KitButton
                        own
                        disabled={busy}
                        onClick={() => change(key, 'probe')}
                        aria-label={`${t('hiveAccount.probe')}: ${key.label || key.provider}`}
                      >
                        {t('hiveAccount.probe')}
                      </KitButton>
                      <KitButton
                        own
                        disabled={busy}
                        onClick={() =>
                          change(key, key.enabled ? 'disable' : 'enable')
                        }
                        aria-label={`${t(key.enabled ? 'hiveAccount.disable' : 'hiveAccount.enable')}: ${key.label || key.provider}`}
                      >
                        {t(
                          key.enabled
                            ? 'hiveAccount.disable'
                            : 'hiveAccount.enable'
                        )}
                      </KitButton>
                    </div>
                  </li>
                ))}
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
              <fieldset disabled={busy || account.providers.length === 0}>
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
                  {t('hiveAccount.label')}
                  <KitInput own name="label" type="text" autoComplete="off" />
                </label>
                <label className="hive-account__secret">
                  {t('hiveAccount.secret')}
                  <KitInput
                    own
                    name="apiKey"
                    type="password"
                    autoComplete="new-password"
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
