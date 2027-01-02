(() => {
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]

  /* ---------- The menu closes behind you ---------- */

  const menu = $('.menu')
  const shut = () => { menu.open = false }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('a')) shut() })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { shut(); $('summary', menu).focus() } })

  /* ---------- See all ---------- */

  $$('[data-more]').forEach((b) => b.addEventListener('click', () => {
    const list = document.getElementById(b.dataset.more), from = $$('li', list).filter((li) => li.offsetParent).length
    list.classList.add('all')
    b.parentElement.remove()
    $$('li a', list)[from].focus({ preventScroll: true })
  }))

  /* ---------- A closer look ---------- */

  const look = $('[data-look]'), shots = $$('[data-open]')
  let at = 0
  const show = (i) => {
    at = (i + shots.length) % shots.length
    const a = shots[at], img = $('[data-look-img]')
    img.src = a.href
    img.alt = $('picture img', a).alt
    $('[data-look-credit]').textContent = a.dataset.credit
  }
  shots.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    show(i)
    look.showModal()
  }))
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => show(at + +b.dataset.step)))
  $('[data-shut]').addEventListener('click', () => look.close())
  look.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) show(at + d) })

  /* ---------- Dates: past ones go, the first screen says what is next ---------- */

  const asked = new URLSearchParams(location.search).get('now')
  const today = new Date(asked || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
  const stops = $$('[data-stops] > li').filter((li) => {
    if (!li.dataset.to || li.dataset.to >= today) return true
    $(`option[value="${li.dataset.place}"]`)?.remove()
    li.remove()
    return false
  })
  const here = stops.find((li) => li.dataset.from <= today && li.dataset.to)
  here?.classList.add('here')
  const open = stops.find((li) => li.dataset.status === 'open')
  const next = $('[data-next]')
  const say = (li) => `${li.dataset.place}, ${$('.when', li).textContent}`
  const lines = []
  if (here && here !== open) lines.push(['', `Now in ${here.dataset.place} until ${$('.when', here).textContent.split(' to ')[1]}`])
  if (open) lines.push(['Booking open: ', say(open)])
  if (lines.length) {
    next.replaceChildren(...lines.flatMap(([b, t], i) => { const s = document.createElement('b'); s.textContent = b; return [...(i ? [document.createElement('br')] : []), s, t] }))
    next.hidden = false
  }

  /* ---------- Booking ---------- */

  const letter = $('[data-letter]')
  const f = letter.elements
  const oops = $('[data-oops]')
  $$('[data-go]').forEach((a) => a.addEventListener('click', () => { f.place.value = a.dataset.go }))

  const age = (born) => { const [y, m, d] = born.split('-').map(Number), [Y, M, D] = today.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0) }
  const wrong = () => {
    const need = [['for', 'who it’s for'], ['story', 'what you’d like'], ['where', 'where you’d like it'], ['size', 'a rough size'], ['place', 'which city'], ['name', 'your name'], ['email', 'your email'], ['born', 'your date of birth']]
    for (const [n] of need) f[n].removeAttribute('aria-invalid')
    const missing = need.filter(([n]) => !f[n].value.trim())
    if (missing.length) return [missing.map(([n]) => n), `I still need ${missing.map(([, t]) => t).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`]
    if (!f.email.checkValidity()) return [['email'], 'That email address doesn’t look right.']
    if (age(f.born.value) < 18) return [['born'], 'You need to be 18 or over to be tattooed.']
    return null
  }
  const text = () => {
    const [y, m, d] = f.born.value.split('-').map(Number)
    const born = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    return `Hello Terrie,\n\nMy tattoo is for ${f.for.value.trim()}.\n\n${f.story.value.trim()}\n\nWhere: ${f.where.value.trim()}\nWidth: about ${f.size.value.trim()} cm\nCity: ${f.place.value}\n\nName: ${f.name.value.trim()}\nDate of birth: ${born}\nEmail: ${f.email.value.trim()}`
  }
  letter.addEventListener('submit', (e) => {
    e.preventDefault()
    const bad = wrong()
    oops.hidden = !bad
    if (bad) {
      oops.textContent = bad[1]
      bad[0].forEach((n) => f[n].setAttribute('aria-invalid', 'true'))
      f[bad[0][0]].focus()
      return
    }
    const sent = $('[data-sent]')
    sent.hidden = false
    sent.focus({ preventScroll: true })
    location.href = `mailto:${letter.action.replace(/^mailto:/, '')}?subject=${encodeURIComponent(`My tattoo is for ${f.for.value.trim()} (${f.place.value})`)}&body=${encodeURIComponent(text())}`
  })
  letter.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'))
  $('[data-copy]').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(text()); e.target.textContent = 'Copied' } catch (err) { e.target.textContent = 'Couldn’t copy' }
  })
})()
