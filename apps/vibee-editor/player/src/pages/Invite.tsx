/**
 * MY LINK, MY CODE AND WHOM THEY BROUGHT (automation/invite-links.t27). The
 * controls are the kit's own; the picture for a story is drawn on the device.
 */
import { useCallback, useEffect, useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { openLoginAtom, userAtom } from '@/atoms/user'
import { Header } from '@/components/Header'
import { inviteCopy } from '@/components/Invite/copy'
import { KitButton, KitCard } from '@/components/Kit/controls'
import { useLanguage } from '@/hooks/useLanguage'
import type { ApiError } from '@/lib/apiFetch'
import { copyText } from '@/lib/copyText'
import { loadInvite, type InviteView } from '@/lib/invite'
import { qrPng, storyPng } from '@/lib/inviteStory'
import { saveFile } from '@/lib/saveFile'
import '@/components/Kit/kit.css'
import './Invite.css'

export function InvitePage() {
  const { lang } = useLanguage()
  const t = inviteCopy(lang)
  const user = useAtomValue(userAtom)
  const openLogin = useSetAtom(openLoginAtom)
  const [view, setView] = useState<InviteView | null>(null)
  const [gate, setGate] = useState<'signIn' | 'failed' | null>(null)
  const [copied, setCopied] = useState(false)
  const [story, setStory] = useState<{ blob: Blob; url: string } | null>(null)

  const load = useCallback(
    () =>
      loadInvite().then(
        v => {
          setView(v)
          setGate(null)
        },
        e => setGate((e as ApiError)?.status === 401 ? 'signIn' : 'failed')
      ),
    []
  )
  useEffect(() => {
    void load()
  }, [load, user?.id])

  const link = view?.link
  useEffect(() => {
    if (!link) return
    let alive = true
    let url = ''
    storyPng(link, t.words).then(
      blob => {
        if (!alive) return
        url = URL.createObjectURL(blob)
        setStory({ blob, url })
      },
      () => undefined // The link and the count stay.
    )
    return () => {
      alive = false
      setStory(null)
      if (url) URL.revokeObjectURL(url)
    }
  }, [link, t])

  const numbers: [string, number][] = view
    ? [
        [t.visits, view.visits],
        [t.people, view.people],
        [t.paid, view.paid],
        [t.tokens, view.tokens],
      ]
    : []

  return (
    <>
      <Header />
      <main className="invite kit-sky">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
        {gate === 'signIn' ? (
          <KitButton role="primary" onClick={() => openLogin(null)}>
            {t.signIn}
          </KitButton>
        ) : null}
        {gate === 'failed' ? (
          <KitCard>
            <p role="alert">{t.failed}</p>
            <KitButton onClick={() => void load()}>{t.again}</KitButton>
          </KitCard>
        ) : null}
        {view && link ? (
          <div className="invite-two">
            <div className="invite-story">
              {story ? (
                <img
                  src={story.url}
                  alt={t.preview}
                  onError={e => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              ) : null}
            </div>
            <div className="invite-side">
              <KitCard>
                <code>{link.replace('https://', '')}</code>
                <KitButton
                  onClick={() =>
                    void copyText(link).then(ok => setCopied(Boolean(ok)))
                  }
                >
                  {copied ? t.copied : t.copy}
                </KitButton>
              </KitCard>
              <KitButton
                role="primary"
                disabled={!story}
                onClick={() =>
                  story && void saveFile(story.blob, 't27-story.png')
                }
              >
                {story ? t.story : t.drawing}
              </KitButton>
              <KitButton
                onClick={() =>
                  void qrPng(link).then(b => saveFile(b, 't27-qr.png'))
                }
              >
                {t.qr}
              </KitButton>
              <dl className="invite-count">
                {numbers.map(([name, n]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{n.toLocaleString(lang)}</dd>
                  </div>
                ))}
              </dl>
              {view.before ? <p>{t.before(view.before)}</p> : null}
              <p>
                {t.counted} {view.reward ? t.percent(view.reward) : t.reward}
              </p>
              <h2>{t.last}</h2>
              {view.last.length ? (
                <ul>
                  {view.last.map(x => (
                    <li key={x.at}>
                      <time>{new Date(x.at).toLocaleDateString(lang)}</time>
                      <span>{t.bought(x.tokens)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t.none}</p>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </>
  )
}
export default InvitePage
