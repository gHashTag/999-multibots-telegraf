const WIDGET_DOMAINS = ['app.t27.ai', 'app.t27.ai']

export function shouldUseTelegramFallback(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  if (!host) return true
  return !WIDGET_DOMAINS.includes(host)
}
