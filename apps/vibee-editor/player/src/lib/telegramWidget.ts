const WIDGET_DOMAINS = [
  'app.t27.ai',
  ...(process.env.PUBLIC_BASE_URL
    ? [new URL(process.env.PUBLIC_BASE_URL).hostname]
    : []),
]

export function shouldUseTelegramFallback(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  if (!host) return true
  return !WIDGET_DOMAINS.includes(host)
}
