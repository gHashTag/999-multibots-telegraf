/**
 * Шлюз DSH (@dsh_t27_bot): проверка initData только токеном этого бота.
 *
 * Общая `verifyTelegramInitData` в `render/auth.ts` принимает подпись любого
 * настроенного бота — для интерфейса управления Harness это слишком широко.
 * Этот шлюз проверяет только токен @dsh_t27_bot, через уже выведенный ключ
 * `HMAC_SHA256(key="WebAppData", msg=bot_token)` (не сам токен), и только для
 * Telegram ID из белого списка.
 *
 * Переменные окружения:
 *   DSH_WEBAPP_DATA_KEY — HMAC_SHA256("WebAppData", <BOT_TOKEN>) в hex.
 *     Без него шлюз отказывает всем.
 *   DSH_ALLOWED_TELEGRAM_IDS — Telegram ID через запятую, которым разрешено
 *     открывать интерфейс DSH (владелец и доверенные разработчики).
 *
 * auth_date окно: 1 час (против 24 часов в общей функции).
 */
import crypto from 'node:crypto'

/** Производный ключ проверки (уже выведенный из токена бота, не сам токен). */
function dshWebappDataKey(): string | null {
  return process.env.DSH_WEBAPP_DATA_KEY ?? null
}

/** Белый список Telegram ID, которым разрешён доступ к интерфейсу DSH. */
function dshAllowedIds(): string[] {
  const raw = process.env.DSH_ALLOWED_TELEGRAM_IDS ?? ''
  return raw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
}

export function verifyDshInitData(initData: string): {
  ok: boolean
  reason?: string
  /** telegram_id из верифицированной подписи, если в белом списке. */
  telegramId?: string
} {
  const key = dshWebappDataKey()
  if (!key) {
    return { ok: false, reason: 'DSH gateway key not configured' }
  }
  if (!initData) return { ok: false, reason: 'empty initData' }

  let params: URLSearchParams
  try {
    params = new URLSearchParams(initData)
  } catch {
    return { ok: false, reason: 'initData is not urlencoded' }
  }

  const hash = params.get('hash')
  if (!hash) return { ok: false, reason: 'no hash in initData' }

  const checkString = [...params.entries()]
    .filter(([k]) => k !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')

  const expected = crypto
    .createHmac('sha256', Buffer.from(key, 'hex'))
    .update(checkString)
    .digest('hex')

  if (
    expected.length !== hash.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hash))
  ) {
    return { ok: false, reason: 'hash mismatch' }
  }

  // Окно свежести: 1 час (общая функция — 24 часа).
  const authDate = Number(params.get('auth_date') || 0)
  const ageHours = (Date.now() / 1000 - authDate) / 3600
  if (!authDate || ageHours > 1)
    return { ok: false, reason: `initData is ${ageHours.toFixed(1)}h old` }

  let userId: string | null = null
  try {
    const id = JSON.parse(params.get('user') || 'null')?.id
    userId = id != null ? String(id) : null
  } catch {
    userId = null
  }

  const allowed = dshAllowedIds()
  if (!userId || !allowed.includes(userId)) {
    return { ok: false, reason: 'telegram_id not in DSH allowlist' }
  }

  return { ok: true, telegramId: userId }
}
