/**
 * THE APP UPDATES ITSELF (owner, 2026-12-26: "the apps are not updated in the
 * bot, and this keeps happening"). Telegram keeps a mini app alive in memory
 * when it is folded away, so a phone could run last week's build for days while
 * the server had the new one: nothing in the page ever asked.
 *
 * Now it asks: when the person comes back to it, and every few minutes while it
 * is open, the page of the server is read past every cache and the name of its
 * script is compared with the one running. A newer one is loaded at once, unless
 * the person has typed something that would be lost; then at the next chance.
 */
export const FRESH_EVERY_MS = 5 * 60_000
const SCRIPT = /assets\/(index-[\w-]+\.js)/
const TRIED = 'fresh-app:tried'

export const scriptOf = (html: string): string | null =>
  html.match(SCRIPT)?.[1] ?? null

/** Reload only for a script that differs and was not already tried in this tab. */
export function shouldReload(
  running: string | null,
  served: string | null,
  tried: string | null
): boolean {
  return Boolean(running && served && running !== served && tried !== served)
}

/** Words not sent yet, or work the page itself calls unfinished. */
export function somethingAtRisk(doc: Document): boolean {
  if (doc.body.dataset.busy === 'true') return true
  return [
    ...doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'textarea, input[type="text"], input:not([type])'
    ),
  ].some(field => field.value.trim() !== field.defaultValue.trim())
}

const remember = (name?: string): string | null => {
  try {
    if (name) sessionStorage.setItem(TRIED, name)
    return sessionStorage.getItem(TRIED)
  } catch {
    // No storage: without the memory a broken release could reload for ever.
    return name ?? 'no-storage'
  }
}

export function keepAppFresh(): () => void {
  const running = scriptOf(
    [...document.scripts].map(s => s.src).find(src => SCRIPT.test(src)) ?? ''
  )
  if (!running) return () => {}
  let newer: string | null = null
  let asking = false

  const move = () => {
    if (!newer || somethingAtRisk(document)) return
    if (!shouldReload(running, newer, remember())) return
    if (remember(newer) !== newer) return
    window.location.reload()
  }
  const ask = async () => {
    if (asking || document.visibilityState !== 'visible') return
    asking = true
    try {
      const page = await fetch(`/?fresh=${Date.now()}`, { cache: 'no-store' })
      if (page.ok) newer = scriptOf(await page.text()) ?? newer
    } catch {
      // Offline: the running build stays, and the next return asks again.
    } finally {
      asking = false
    }
    move()
  }
  const back = () => void ask()
  document.addEventListener('visibilitychange', back)
  window.addEventListener('pageshow', back)
  window.addEventListener('focus', back)
  const timer = window.setInterval(back, FRESH_EVERY_MS)
  return () => {
    document.removeEventListener('visibilitychange', back)
    window.removeEventListener('pageshow', back)
    window.removeEventListener('focus', back)
    window.clearInterval(timer)
  }
}
