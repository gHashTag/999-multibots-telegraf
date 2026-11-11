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
const TABS = [
  W.SAY_TAB_HOME,
  W.SAY_TAB_CATALOG,
  W.SAY_TAB_ORDERS,
  W.SAY_TAB_PROFILE,
].filter(Boolean)
let active = 0
const views = []
const head = el('div', null, 'tma-head')
head.append(el('div', W.SAY_BRAND || '', 'tma-brand'))
const title = el('div', W.SAY_TAB_HOME || '', 'tma-title')
head.append(title)
root.append(head)
const body = el('div', null, 'tma-body')
root.append(body)
const bar = el('div', null, 'tma-tabbar')
function show(i) {
  active = i
  title.textContent = TABS[i] || ''
  views.forEach((v, k) => {
    v.style.display = k === i ? '' : 'none'
  })
  ;[...bar.children].forEach((b, k) =>
    b.classList.toggle('tma-active', k === i)
  )
}
TABS.forEach((label, i) => {
  const b = el('button', label, 'tma-tab')
  b.type = 'button'
  b.addEventListener('click', () => show(i))
  bar.append(b)
})
root.append(bar)
function view(build) {
  const v = el('div', null, 'tma-view')
  build(v)
  body.append(v)
  views.push(v)
  return v
}
view(v => {
  v.append(el('div', W.SAY_GREETING || '', 'tma-greeting'))
  const hero = el('div', null, 'tma-hero')
  hero.append(el('div', W.SAY_HERO_TITLE || '', 'tma-hero-title'))
  hero.append(el('div', W.SAY_HERO_SUB || '', 'tma-hero-sub'))
  const cta = el('button', W.SAY_HERO_CTA || '', 'tma-cta')
  cta.type = 'button'
  hero.append(cta)
  v.append(hero)
  const qa = el('div', null, 'tma-qa')
  ;[W.SAY_QA_BOOK, W.SAY_QA_ORDERS, W.SAY_QA_SUPPORT]
    .filter(Boolean)
    .forEach(t => qa.append(el('button', t, 'tma-chip')))
  v.append(qa)
  v.append(el('div', W.SAY_SECTION_POPULAR || '', 'tma-section'))
  const rail = el('div', null, 'tma-rail')
  const n = Number(W.K_POPULAR_CARDS) || 3
  const names = W.SAY_POPULAR || []
  for (let i = 0; i < n; i++) rail.append(el('div', names[i] || '', 'tma-card'))
  v.append(rail)
})
view(v => v.append(el('p', W.SAY_EMPTY_ORDERS || '', 'tma-empty')))
view(v => v.append(el('p', W.SAY_EMPTY_ORDERS || '', 'tma-empty')))
view(v => v.append(el('p', W.SAY_TAB_PROFILE || '', 'tma-empty')))
show(0)
const tabQ = new URLSearchParams(location.search).get('tab')
if (tabQ != null && TABS[Number(tabQ)] != null) {
  bar.children[Number(tabQ)].click()
}
