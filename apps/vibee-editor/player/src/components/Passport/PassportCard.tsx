import { useMemo, useState } from 'react'
import { QUIET_ZONE, qrModules, qrPath } from '@/components/Profile/qrMatrix'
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
  const code = useMemo(() => (p.link ? qrModules(p.link) : null), [p.link])
  const side = code ? code.length + QUIET_ZONE * 2 : 0

  return (
    <article className="pass-card" aria-label={`${t.page}: ${name}`}>
      <div className="pass-card__body">
        <div className="pass-card__photo">
          {p.photoUrl && p.photoUrl !== broken ? (
            <img
              src={p.photoUrl}
              alt={t.photoOf(name)}
              onError={() => setBroken(p.photoUrl)}
            />
          ) : (
            <span aria-hidden="true">{passportInitials(p.name) || 'T27'}</span>
          )}
        </div>
        <div className="pass-card__who">
          <p className="pass-card__kind">{t.twin}</p>
          <h1 title={name}>{name}</h1>
          {p.username && (
            <p className="pass-card__handle" title={`@${p.username}`}>
              @{p.username}
            </p>
          )}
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
        </div>
        {code && (
          <svg
            className="pass-card__qr"
            viewBox={`0 0 ${side} ${side}`}
            role="img"
            aria-label={t.qr}
          >
            <rect width={side} height={side} fill="#fff" />
            <path d={qrPath(code)} fill="#000" shapeRendering="crispEdges" />
          </svg>
        )}
      </div>
      <p className="pass-card__zone" aria-hidden="true">
        <span>{lines[0]}</span>
        <span>{lines[1]}</span>
      </p>
    </article>
  )
}
