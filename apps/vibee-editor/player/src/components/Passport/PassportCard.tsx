import { useMemo, useState } from 'react'
import { QUIET_ZONE, qrDrawing, qrModules } from '@/components/Profile/qrMatrix'
import { braid, rosette } from '@/components/Kit/guilloche'
import '@/components/Kit/kit.css'
import type { Language } from '@/hooks/useLanguage'
import {
  passportInitials,
  passportMachineLines,
  type PassportStatus,
} from '../../../../packages/vibee-atoms/src/digital-passport'
import { passportCopy, passportDate } from './copy'

interface Props {
  lang: Language
  number: string
  name: string
  username: string | null
  status: PassportStatus
  issuedAt: string
  photoUrl: string | null
  /** The public page's address, or null: no page, no code. */
  link?: string | null
}

/** The document itself. The owner's page and the public page draw this one. */
export function PassportCard(p: Props) {
  const t = passportCopy(p.lang)
  const [broken, setBroken] = useState<string | null>(null)
  const name = p.name || t.noName
  const lines = passportMachineLines({
    number: p.number,
    name: p.name || p.username || '',
    issuedAt: p.issuedAt,
  })
  const code = useMemo(
    () => (p.link ? qrDrawing(qrModules(p.link)) : null),
    [p.link]
  )
  const engraving = useMemo(
    () => ({ rose: rosette(p.number), seam: braid(p.number, 800, 14) }),
    [p.number]
  )
  const side = code ? code.size + QUIET_ZONE * 2 : 0

  return (
    <article className="pass-card kit-beam" aria-label={`${t.page}: ${name}`}>
      <p className="pass-card__top">
        <span>{t.page}</span>
        <span>T27</span>
      </p>
      <div className="pass-card__body">
        <div className="pass-card__portrait">
          <svg
            className="pass-card__rose"
            viewBox="-110 -110 220 220"
            aria-hidden="true"
          >
            {engraving.rose.map(d => (
              <path key={d.slice(0, 24)} d={d} />
            ))}
          </svg>
          <div className="pass-card__photo">
            {p.photoUrl && p.photoUrl !== broken ? (
              <img
                src={p.photoUrl}
                alt={t.photoOf(name)}
                onError={() => setBroken(p.photoUrl)}
              />
            ) : (
              <span aria-hidden="true">
                {passportInitials(p.name) || 'T27'}
              </span>
            )}
          </div>
        </div>
        <div className="pass-card__who">
          <h1 title={name}>{name}</h1>
          {p.username && (
            <p className="pass-card__handle" title={`@${p.username}`}>
              @{p.username}
            </p>
          )}
        </div>
        {code && (
          <svg
            className="pass-card__qr"
            viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${side} ${side}`}
            role="img"
            aria-label={t.qr}
          >
            <path d={code.dots} />
            <path d={code.eyes} fillRule="evenodd" />
          </svg>
        )}
      </div>
      <dl>
        <div>
          <dt>{t.number}</dt>
          <dd className="pass-mono">{p.number}</dd>
        </div>
        <div>
          <dt>{t.issued}</dt>
          <dd>{passportDate(p.issuedAt, p.lang)}</dd>
        </div>
        <div>
          <dt>{t.status}</dt>
          <dd data-testid="passport-status">{t.statuses[p.status]}</dd>
        </div>
      </dl>
      <svg
        className="pass-card__seam"
        viewBox="0 0 800 14"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {engraving.seam.map(d => (
          <path key={d.slice(0, 40)} d={d} />
        ))}
      </svg>
      <p className="pass-card__zone" aria-hidden="true">
        <span>{lines[0]}</span>
        <span>{lines[1]}</span>
      </p>
    </article>
  )
}
