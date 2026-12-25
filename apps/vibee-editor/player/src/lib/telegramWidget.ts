/*
 * Hosts where the Telegram login widget is registered with the bot.
 *
 * The list holds app.t27.ai only. The Railway origin
 * `vibee-editor-production.up.railway.app` used to sit here as the second
 * registered domain; that host is dead (the 2026-12-07 cutover to the VPS),
 * and the compiled url-gate spec refuses any bundle whose .js assets name a
 * dead host, so it cannot ship inside the mini app. A person who opens the
 * app on an unknown host gets the fallback sign-in button, which is the
 * safe answer for a domain that no longer serves the app.
 */
const WIDGET_DOMAINS = ['app.t27.ai']

export function shouldUseTelegramFallback(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  if (!host) return true
  return !WIDGET_DOMAINS.includes(host)
}
