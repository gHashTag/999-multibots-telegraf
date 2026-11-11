// generated alongside the page by build-lesson-page.mjs -- thin shell only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text, cls) => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text != null) n.textContent = String(text)
  return n
}
const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/></svg>',
  receipt:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h14v18l-2-1.5L15 21l-2-1.5L11 21l-2-1.5L7 21l-2-1.5Z"/><path d="M9 8h6M9 12h6"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>',
}
const TABS = [
  { label: W.SAY_TAB_HOME, icon: 'home' },
  { label: W.SAY_TAB_CATALOG, icon: 'grid' },
  { label: W.SAY_TAB_ORDERS, icon: 'receipt' },
  { label: W.SAY_TAB_PROFILE, icon: 'user' },
].filter(t => t.label)

// brand-head: mark + name/place, like the reference brand-bar.
const head = el('div', null, 'tma-head')
const brand = el('div', null, 'tma-brand')
const mark = el(
  'div',
  (W.SAY_BRAND || 'TC')
    .split(' ')
    .map(w => w[0])
    .join(''),
  'tma-mark'
)
const words = el('div', null, 'tma-words')
words.append(el('div', W.SAY_BRAND || '', 'tma-name'))
words.append(el('div', W.SAY_BRAND_PLACE || 'concierge', 'tma-place'))
brand.append(mark, words)
head.append(brand)
const title = el('div', TABS[0] ? TABS[0].label : '', 'tma-title')
head.append(title)
root.append(head)

const body = el('div', null, 'tma-body')
root.append(body)
const views = []
function show(i) {
  title.textContent = TABS[i] ? TABS[i].label : ''
  views.forEach((v, k) => {
    v.style.display = k === i ? '' : 'none'
  })
  ;[...bar.children].forEach((b, k) =>
    b.classList.toggle('tma-active', k === i)
  )
}
const bar = el('div', null, 'tma-tabbar')
TABS.forEach((t, i) => {
  const b = el('button', null, 'tma-tab')
  b.type = 'button'
  b.insertAdjacentHTML('afterbegin', ICONS[t.icon] || ICONS.home)
  b.append(el('div', t.label, 'tma-label'))
  b.addEventListener('click', () => show(i))
  bar.append(b)
})
root.append(bar)
function view(build) {
  const v = el('div', null, 'tma-view')
  build(v)
  body.append(v)
  return v
}

// HOME: greeting, hero, quick actions, popular as the pixel-card grid.
view(v => {
  v.append(el('div', W.SAY_GREETING || '', 'tma-greeting'))
  const hero = el('div', null, 'tma-hero')
  hero.append(el('div', W.SAY_HERO_TITLE || '', 'tma-hero-title'))
  hero.append(el('div', W.SAY_HERO_SUB || '', 'tma-hero-sub'))
  const cta = el('button', W.SAY_HERO_CTA || '', 'tma-btn tma-cta')
  cta.type = 'button'
  hero.append(cta)
  v.append(hero)
  const qa = el('div', null, 'tma-qa')
  ;[W.SAY_QA_BOOK, W.SAY_QA_ORDERS, W.SAY_QA_SUPPORT]
    .filter(Boolean)
    .forEach(t => qa.append(el('button', t, 'tma-chip')))
  v.append(qa)
  v.append(el('div', W.SAY_SECTION_POPULAR || '', 'tma-section'))
  const grid = el('div', null, 'tma-grid')
  const names = W.SAY_POPULAR || []
  const n = Math.max(Number(W.K_POPULAR_CARDS) || 4, names.length)
  for (let i = 0; i < n; i++) {
    const c = el('div', null, 'tma-card')
    c.append(el('div', names[i] || '', 'tma-hero-title'))
    c.append(el('div', W.SAY_POPULAR_SUB || '', 'tma-hero-sub'))
    c.append(
      el('button', W.SAY_POPULAR_CTA || W.SAY_CHECK || 'Open', 'tma-btn')
    )
    grid.append(c)
  }
  v.append(grid)
})
// CATALOG / ORDERS / PROFILE: the slice's honest empty states.
view(v =>
  v.append(
    el('p', W.SAY_CATALOG_EMPTY || W.SAY_EMPTY_ORDERS || '', 'tma-empty')
  )
)
view(v => v.append(el('p', W.SAY_EMPTY_ORDERS || '', 'tma-empty')))
view(v => v.append(el('p', W.SAY_TAB_PROFILE || '', 'tma-empty')))
show(0)
const tabQ = new URLSearchParams(location.search).get('tab')
if (tabQ != null && TABS[Number(tabQ)] != null) {
  bar.children[Number(tabQ)].click()
}
