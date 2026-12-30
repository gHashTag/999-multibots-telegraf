import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import { KitAnchor, KitArea, KitButton } from '../Kit/controls'
import './PaperPanel.css'

/*
 * THE PAPER PANEL (chat-studio.t27 v5, PAPER_IN). Beside the UCZENIY chat:
 * the LaTeX source of this conversation on the left, its live PDF preview
 * on the right. Both hands write it: a person edits the source and saves,
 * the agent edits through the paper tools — saveAndBuildPaper is the single
 * writer, rev increments once per write, and the preview follows via the
 * `rev` query param on the shelf URL (the cache-bust, paper.t27 §1).
 *
 * A compile that fails KEEPS the source and shows why (the log tail from
 * tectonic): a lost edit is the worst outcome. Numbers (pages) come from
 * pdfinfo on the server; the panel shows them, it never invents them.
 */

export interface PaperLint {
  rule: string
  line: number
}

export interface PaperDoc {
  rev: number
  tex: string
  pdfUrl: string | null
  pages: number
  compiled: boolean
  mainfont: string | null
  lint: PaperLint[]
}

export interface PaperSaveResult {
  ok: boolean
  doc?: PaperDoc
  reason?: string
  logTail?: string
}

const PAPER = 'scientist'

/** The chat's crew that lives with a paper panel (chat-studio.t27 v5: PAPER_IN). */
export const isPaperCrew = (crew: string): boolean => crew === PAPER

const paperUrl = (base: string, agent: string, conv: string): string =>
  `${base}/api/agent/paper?agent=${encodeURIComponent(agent)}&conversation=${encodeURIComponent(conv)}`

/**
 * The paper client, apart from the component so the tests can drive it
 * without a React tree. `fetch` is injected by the tests.
 */
export async function fetchPaperDoc(
  agent: string,
  conversation: string,
  fetchImpl: typeof fetch = fetch,
  base: string = API_BASE
): Promise<PaperDoc | null> {
  const res = await fetchImpl(paperUrl(base, agent, conversation), {
    headers: authHeaders(),
  })
  if (!res.ok) return null
  const body = await res.json()
  return (body?.doc as PaperDoc) ?? null
}

export async function savePaperDoc(
  agent: string,
  conversation: string,
  tex: string,
  fetchImpl: typeof fetch = fetch,
  base: string = API_BASE
): Promise<PaperSaveResult> {
  const res = await fetchImpl(paperUrl(base, agent, conversation), {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ agent, conversation, tex }),
  })
  const body = await res.json().catch(() => ({}))
  return {
    ok: Boolean(body?.ok),
    doc: (body?.doc as PaperDoc) ?? undefined,
    reason: body?.reason,
    logTail: body?.log_tail ?? body?.logTail,
  }
}

export default function PaperPanel({
  agent = PAPER,
  conversation,
}: {
  agent?: string
  conversation: string
}): React.JSX.Element {
  const { t } = useLanguage()
  const [tex, setTex] = useState('')
  const [doc, setDoc] = useState<PaperDoc | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [open, setOpen] = useState(false)
  const pollRef = useRef<number | null>(null)

  const applyDoc = useCallback(
    (d: PaperDoc | null) => {
      if (!d) return
      setDoc(d)
      // Never overwrite an unsaved hand edit with the agent's write.
      setTex(prev => (dirty ? prev : d.tex))
    },
    [dirty]
  )

  const reload = useCallback(async () => {
    try {
      applyDoc(await fetchPaperDoc(agent, conversation))
    } catch {
      /* the panel keeps the last view; a save reports failures */
    }
  }, [agent, conversation, applyDoc])

  useEffect(() => {
    void reload()
  }, [reload])

  // Poll while the panel is open: the agent's writes surface without a reload.
  useEffect(() => {
    if (!open) return
    pollRef.current = window.setInterval(() => void reload(), 5000)
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [open, reload])

  const save = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const r = await savePaperDoc(agent, conversation, tex)
      if (r.doc) setDoc(r.doc)
      if (r.ok) {
        setDirty(false)
      } else {
        setError(r.reason ?? t('vibee.build-failed'))
      }
    } catch {
      setError(t('vibee.build-failed'))
    } finally {
      setBusy(false)
    }
  }

  const pdfSrc =
    doc?.pdfUrl && doc.compiled
      ? `${doc.pdfUrl}${doc.pdfUrl.includes('?') ? '&' : '?'}rev=${doc.rev}`
      : null

  return (
    <div className="paper-panel">
      <KitButton
        className="paper-panel-toggle"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        {open ? '▾' : '▸'} {t('paper.title')}
      </KitButton>
      {open && (
        <div className="paper-panel-body">
          <div className="paper-edit">
            <KitArea
              className="paper-tex"
              spellCheck={false}
              value={tex}
              placeholder={t('vibee.paper-hint')}
              onChange={e => {
                setTex(e.target.value)
                setDirty(true)
              }}
            />
            <div className="paper-actions">
              <KitButton
                className="paper-save"
                disabled={busy || !dirty}
                onClick={() => void save()}
              >
                {busy
                  ? t('vibee.saving')
                  : dirty
                    ? `${t('vibee.saved')} · …`
                    : doc
                      ? `${t('vibee.saved-rev')} r${doc.rev}`
                      : t('vibee.saved')}
              </KitButton>
              {pdfSrc && (
                <KitAnchor
                  className="paper-open"
                  href={pdfSrc}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('vibee.download')}
                </KitAnchor>
              )}
            </div>
            {doc && (
              <div className="paper-status">
                {doc.compiled ? (
                  <span>
                    {t('vibee.pages')}: {doc.pages} · {t('vibee.font')}:{' '}
                    {doc.mainfont ?? '—'}
                  </span>
                ) : null}
                {doc.lint.length > 0 && (
                  <ul className="paper-lint">
                    {doc.lint.map((v, i) => (
                      <li key={i}>
                        {v.rule} @ {v.line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {error && (
              <div className="paper-error">
                <span>{error}</span>
              </div>
            )}
          </div>
          <div className="paper-preview">
            {pdfSrc ? (
              <iframe title="paper-preview" src={pdfSrc} />
            ) : (
              <div className="paper-preview-empty">
                {error ? t('vibee.build-failed') : t('vibee.saving')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
