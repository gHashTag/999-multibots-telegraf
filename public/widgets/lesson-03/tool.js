// generated alongside the page by build-lesson-page.mjs -- thin loader only.
import '../infographic.js'
const W = window.T27_WIDGET || {}
const root = document.getElementById('widget')
const el = (tag, text) => {
  const n = document.createElement(tag)
  if (text != null) n.textContent = String(text)
  return n
}
const fig = el('figure')
fig.className = 'ig-flow'
const lab = el('label', W.SAY_ANSWER_LABEL || '')
lab.htmlFor = 'lw-in'
const input = document.createElement('textarea')
input.id = 'lw-in'
input.rows = 8
input.placeholder = 'module answer; ... test law { ... }'
const btn = el('button', W.SAY_CHECK || '')
const out = el('p', '')
out.setAttribute('aria-live', 'polite')
btn.addEventListener('click', async () => {
  btn.disabled = true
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
    out.textContent = j.said || ''
  } catch {
    out.textContent = 'grade server unreachable'
  }
  btn.disabled = false
})
fig.append(lab, input, btn, out)
root.append(fig)
