import { appLinkFor } from '@/lib/appLink'
import { QUIET_ZONE, qrModules, qrPath } from './qrMatrix'

// The bot answers /start with a button to our own address. The main app of the
// bot (?startapp=) is an address kept in BotFather, and it stayed on a host
// that is gone. The payload is this public link only: no code and no session.
const LINK = appLinkFor('t27ai_bot', 'profile')
const MODULES = qrModules(LINK)
const VIEWBOX_SIZE = MODULES.length + QUIET_ZONE * 2
const QR_PATH = qrPath(MODULES)

export function TelegramMiniAppQr({
  expanded = false,
}: {
  expanded?: boolean
}) {
  return (
    <details className="pair-with-app__qr" open={expanded || undefined}>
      <summary>{'Открыть Mini App по QR'}</summary>
      <div className="pair-with-app__qr-content">
        <svg
          className="pair-with-app__qr-code"
          viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
          role="img"
          aria-label="QR-код для Mini App @t27ai_bot"
          shapeRendering="crispEdges"
        >
          <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="#ffffff" />
          <path d={QR_PATH} fill="#000000" />
        </svg>
        <div className="pair-with-app__qr-copy">
          <strong>{'Сканируйте камерой телефона'}</strong>
          <span>
            {
              'Откроется официальный Mini App. Код входа, токен и данные сессии в QR не передаются.'
            }
          </span>
          <a
            className="pair-with-app__qr-link"
            href={LINK}
            target="_blank"
            rel="noreferrer"
          >
            {'Открыть @t27ai_bot напрямую'}
          </a>
        </div>
      </div>
    </details>
  )
}
