import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PassportCard } from '@/components/Passport/PassportCard'
import { VoicePlayer } from '@/components/Passport/VoicePlayer'
import { passportCopy } from '@/components/Passport/copy'
import { useLanguage } from '@/hooks/useLanguage'
import {
  loadPublicPassport,
  publicFileUrl,
  publicPageUrl,
  type PublicPassport,
} from '@/lib/passport'
import '@/components/Kit/kit.css'
import '@/components/Passport/Passport.css'

/** What a stranger with the link sees: only what the owner switched on. */
export function PublicPassportPage() {
  const { token = '' } = useParams<{ token: string }>()
  const { lang } = useLanguage()
  const t = passportCopy(lang)
  const [card, setCard] = useState<PublicPassport | null | 'failed'>()
  const [voice, setVoice] = useState<Blob | null>(null)

  useEffect(() => {
    let alive = true
    loadPublicPassport(token).then(
      async found => {
        if (!alive) return
        setCard(found)
        if (!found?.voice) return
        const res = await fetch(publicFileUrl(token, 'voice'))
        if (alive && res.ok) setVoice(await res.blob())
      },
      () => alive && setCard('failed')
    )
    return () => {
      alive = false
    }
  }, [token])

  return (
    <div className="pass-page kit-sky">
      <main id="main-content">
        {card && card !== 'failed' ? (
          <>
            <PassportCard
              lang={lang}
              number={card.number}
              name={card.name}
              username={card.username}
              status={card.status}
              issuedAt={card.issued_at}
              photoUrl={card.face ? publicFileUrl(token, 'face') : null}
              link={publicPageUrl(token)}
            />
            {card.status === 'paused' && (
              <p className="pass-note">{t.publicPaused}</p>
            )}
            {voice && (
              <section aria-labelledby="pass-voice">
                <h2 id="pass-voice">{t.voiceTitle}</h2>
                <VoicePlayer lang={lang} blob={voice} />
              </section>
            )}
          </>
        ) : (
          <div className="pass-gate" role="status">
            {card === undefined ? (
              <p>{t.loading}</p>
            ) : (
              <>
                <h1>{card === null ? t.publicGone : t.errors.unavailable}</h1>
                {card === null && <p>{t.publicGoneWhy}</p>}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default PublicPassportPage
