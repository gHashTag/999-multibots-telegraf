// generated alongside the page by build-lesson-page.mjs -- thin loader only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text, cls) => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text != null) n.textContent = String(text)
  return n
}
const fig = el('figure', null, 'ig-answer')
const lab = el('label', W.SAY_ANSWER_LABEL || '')
lab.htmlFor = 'lw-in'
const input = document.createElement('textarea')
input.id = 'lw-in'
input.rows = 8
input.placeholder = 'module answer; ... test law { ... }'
const btn = el('button', W.SAY_CHECK || '')
btn.type = 'button'
const out = el('p', '', 'ig-verdict')
out.setAttribute('aria-live', 'polite')
btn.addEventListener('click', async () => {
  btn.disabled = true
  out.classList.remove('ig-pass')
  out.textContent = '...'
  try {
    const r = await fetch('/api/lesson/grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lessonNo: Number(W.K_LESSON_NO),
        source: input.value,
      }),
    })
    const j = await r.json()
    out.textContent = j.said || (j.ok ? 'ok' : 'not yet')
    if (j.ok) out.classList.add('ig-pass')
  } catch {
    out.textContent =
      'the grade server is unreachable -- the answer is kept in the field'
  }
  btn.disabled = false
})
fig.append(lab, input, btn, out)
root.append(fig)
const q = new URLSearchParams(location.search)
const e2e = q.get('e2e_source')
if (e2e != null) {
  input.value = e2e
  btn.click()
}
