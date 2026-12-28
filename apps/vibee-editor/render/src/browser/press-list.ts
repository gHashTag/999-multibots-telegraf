/**
 * WHAT ON THE PAGE CAN BE PRESSED (browser-press-list.t27).
 *
 * The text of a page does not say which of its words are a link: on
 * 2026-12-28 the agent read "Learn more" on example.com and answered that the
 * page has no links. So browser_read names the links, buttons and fields by
 * the words browser_click finds them by (find-target.ts), and a press that
 * found nothing says what is there instead.
 */
import {
  BUTTONS_SHOWN,
  FIELDS_SHOWN,
  HINTS_SHOWN,
  KINDS,
  LABEL_CHARS,
  LINKS_SHOWN,
  LOOKED_AT,
} from '../spec/browser-press-list.gen'
import { isListed } from '../spec/browser-press-list.logic'

type Kind = (typeof KINDS)[number]
export type PressList = Partial<Record<Kind, string[]>>

const MOST: Record<Kind, number> = {
  links: LINKS_SHOWN,
  buttons: BUTTONS_SHOWN,
  fields: FIELDS_SHOWN,
}

/**
 * Runs in the page; returns [kind, words, on the screen now] per element.
 * Every open shadow root is walked, as find-target.ts does. The value of a
 * field is not read: only a submit button's own value is its name.
 */
export const PRESS_PROBE = `(() => {
  const roots = [document];
  for (let i = 0; i < roots.length && roots.length < 500; i++)
    for (const el of roots[i].querySelectorAll('*'))
      if (el.shadowRoot) roots.push(el.shadowRoot);
  const BUTTON = 'button, [role="button"], [role="menuitem"], [role="tab"], input[type="submit"], input[type="button"]';
  const FIELD = 'input, textarea, select, [contenteditable="true"], [role="textbox"]';
  const LINK = 'a[href], [role="link"]';
  const words = t => (t || '').trim().replace(/\\s+/g, ' ');
  const first = (...all) => all.map(words).find(Boolean) || '';
  const out = [];
  for (const root of roots)
    for (const el of root.querySelectorAll([BUTTON, FIELD, LINK].join(', '))) {
      if (out.length >= ${LOOKED_AT}) return out;
      const kind = el.matches(BUTTON) ? '${KINDS[1]}' : el.matches(FIELD) ? '${KINDS[2]}' : '${KINDS[0]}';
      if (el.type === 'hidden' || el.disabled) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 4 || r.height <= 4) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
      const aria = el.getAttribute('aria-label'), title = el.getAttribute('title');
      const name = kind === '${KINDS[2]}'
        ? first(el.getAttribute('placeholder'), aria, el.labels && el.labels[0] && el.labels[0].innerText, title)
        : first(el.innerText, el.tagName === 'INPUT' ? el.value : '', aria, title);
      if (!name) continue;
      out.push([kind, name.slice(0, ${LABEL_CHARS}).trim(), r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth]);
    }
  return out;
})()`

/** The page's answer made into the list; anything else is an empty one. */
export function pressListOf(raw: unknown): PressList {
  const rows = (Array.isArray(raw) ? raw : []).filter(
    (r): r is [Kind, string, unknown] =>
      Array.isArray(r) &&
      KINDS.some(k => k === r[0]) &&
      typeof r[1] === 'string'
  )
  const list: PressList = {}
  // What is on the screen now goes first; the order of the page is kept.
  for (const [kind, name] of [
    ...rows.filter(r => r[2] === true),
    ...rows.filter(r => r[2] !== true),
  ]) {
    const had = list[kind] ?? []
    const same = had.some(n => n.toLowerCase() === name.toLowerCase())
    if (isListed(name !== '', same, had.length, MOST[kind]))
      list[kind] = [...had, name]
  }
  return list
}

/** From here on an error holds words of the page; the journal stops before it. */
export const HINT_MARK = ' The page has: '

/** For a press that found nothing: the words that are there. */
export function hintOf(list: PressList): string {
  const there = [...(list.buttons ?? []), ...(list.links ?? [])]
  return there.length
    ? `${HINT_MARK}${there
        .slice(0, HINTS_SHOWN)
        .map(n => `"${n}"`)
        .join(', ')}.`
    : ''
}
