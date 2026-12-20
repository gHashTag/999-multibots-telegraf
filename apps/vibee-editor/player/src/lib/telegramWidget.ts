/*
 * Hosts where the Telegram login widget is registered with the bot. Both are
 * legitimate mini app origins (docs/architecture/botfather-main-app.md names
 * exactly these two). The list used to say ['app.t27.ai', 'app.t27.ai'] --
 * a duplicate that silently dropped the platform origin, so the widget was
 * refused on one of the two places the app actually lives and the person
 * saw the fallback button on production.
 */
const WIDGET_DOMAINS = ['app.t27.ai', 'vibee-editor-production.up.platform.app']

export function shouldUseTelegramFallback(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  if (!host) return true
  return !WIDGET_DOMAINS.includes(host)
}
