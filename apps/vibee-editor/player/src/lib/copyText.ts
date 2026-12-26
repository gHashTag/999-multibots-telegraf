/**
 * COPY THAT WORKS WHERE THE CLIPBOARD API DOES NOT.
 *
 * `navigator.clipboard` exists in embedded browsers (Telegram, an app's own
 * browser pane) and still refuses every write there. The older command copies
 * a selection inside the click itself, so it goes first; the API is the second
 * try. When both refuse, the text on the page is left selected, and one
 * keystroke copies it.
 */
function copySelection(text: string): boolean {
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  // On screen and not `display: none`, or there is nothing to select. The font
  // is 16px so that a phone does not zoom in on focus.
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  const before = document.activeElement as HTMLElement | null
  document.body.append(field)
  field.select()
  field.setSelectionRange(0, text.length)
  let done = false
  try {
    done = document.execCommand('copy')
  } catch {
    done = false
  }
  field.remove()
  before?.focus?.({ preventScroll: true })
  return done
}

export async function copyText(
  text: string,
  shown?: HTMLElement | null
): Promise<'copied' | 'selected'> {
  if (copySelection(text)) return 'copied'
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    if (shown) getSelection()?.selectAllChildren(shown)
    return 'selected'
  }
}
