(() => {
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const SVG = 'http://www.w3.org/2000/svg'
  const svg = (tag, attrs = {}) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e }

  /* ---------- First screen: the line is written large across the page, then lands on the arm ---------- */

  const arm = $('.hero .ink')
  const strokes = $$('path', arm)
  const intro = () => {
    const box = arm.getBoundingClientRect()
    const unit = box.width / 1000
    const cx = 476 * unit, cy = 331 * unit             // the middle of the writing, in the photograph
    const wide = 768 * unit                            // its length along the slope
    const k = Math.min(innerWidth * .88 / wide, 2.6)
    arm.style.transformOrigin = `${cx}px ${cy}px`
    arm.style.transform = `translate(${innerWidth / 2 - box.left - cx}px,${innerHeight * .47 - box.top - cy}px) rotate(-16deg) scale(${k})`
    const lengths = strokes.map((p) => p.getTotalLength())
    const total = lengths.reduce((a, b) => a + b, 0)
    let at = 250
    const running = strokes.map((p, i) => {
      const ms = Math.max(60, lengths[i] / total * 2100)
      const a = p.animate([{ strokeDashoffset: 1, visibility: 'visible' }, { strokeDashoffset: 0, visibility: 'visible' }], { duration: ms, delay: at, easing: 'ease-in-out', fill: 'forwards' })
      at += ms + 45
      return a
    })
    let landed = false
    const land = (hurry) => {
      if (landed) return
      landed = true
      clearTimeout(timer)
      if (hurry) running.forEach((a) => a.finish())
      root.classList.add('land')
      arm.style.transform = 'none'
      for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) removeEventListener(e, rush)
      setTimeout(() => {
        root.classList.remove('intro', 'land')
        running.forEach((a) => a.cancel())
        arm.style.transform = ''
      }, 1500)
      try { sessionStorage.setItem('seen', '1') } catch (e) {}
    }
    const rush = () => land(true)
    const timer = setTimeout(land, at + 260)
    for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(e, rush, { passive: true })
  }
  if (root.classList.contains('intro')) requestAnimationFrame(intro)

  /* ---------- Every other tattoo: held still while you scroll. Drawn, a pause, then the photograph soaks through ---------- */

  const plates = []
  const ease = (t) => t * t * (3 - 2 * t)

  const prepare = (holder, [h, line, paths]) => {
    const img = $('img', holder)
    const g = svg('svg', { class: 'ink', viewBox: `0 0 1000 ${h}`, 'stroke-width': line, 'aria-hidden': 'true' })
    const ps = paths.map((d) => { const p = svg('path', { d, pathLength: 1 }); p.style.cssText = 'stroke-dasharray:1 2;stroke-dashoffset:1;visibility:hidden'; g.append(p); return p })
    img.parentNode.after(g)
    const len = ps.map((p) => Math.max(12, p.getTotalLength()))
    const sum = len.reduce((a, b) => a + b, 0)
    let run = 0
    const spans = len.map((l) => { const s = [run / sum, (run += l) / sum]; return s })
    const shown = ps.map(() => 0)
    // the photograph soaks outwards from the middle of the ink
    const q = g.getBBox()
    const cx = (q.x + q.width / 2) / 1000, cy = (q.y + q.height / 2) / h
    const long = clamp(q.width / q.height, .8, 1.7)
    img.style.cssText += ';mask-repeat:no-repeat;-webkit-mask-repeat:no-repeat'
    img.style.opacity = 0
    let warm = false
    return (p) => {
      if (p > 0 && !warm) { warm = true; img.decode().catch(() => {}) }        // ready before it is needed
      const w = clamp(p / .5)
      spans.forEach(([a, b], i) => {
        const v = clamp((w - a) / (b - a))
        if (v === shown[i]) return
        shown[i] = v
        ps[i].style.visibility = v ? 'visible' : 'hidden'
        ps[i].style.strokeDashoffset = 1 - v
      })
      const soak = clamp((p - .6) / .34)
      img.style.opacity = ease(clamp(soak * 3))
      if (soak > 0 && soak < 1) {
        const W = img.clientWidth, H = img.clientHeight, size = (.25 + 4.6 * soak ** 1.7) * Math.max(W, H)
        img.style.webkitMaskImage = img.style.maskImage = 'url(img/wash.webp)'
        img.style.webkitMaskSize = img.style.maskSize = `${size * long}px ${size}px`
        img.style.webkitMaskPosition = img.style.maskPosition = `${cx * W - size * long / 2}px ${cy * H - size / 2}px`
      } else img.style.webkitMaskImage = img.style.maskImage = 'none'
      g.style.opacity = 1 - ease(clamp((p - .88) / .12))
    }
  }

  let ticking = false, last = 0
  const tick = (now) => {
    let moving = false
    const catchUp = 1 - Math.exp(-Math.min(120, Math.max(16, now - last)) / 85)        // the same pace on a slow phone as on a fast one
    last = now
    for (const p of plates) {
      const t = p.target()
      const gap = t - p.now
      if (Math.abs(gap) < .0008) { if (p.now !== t) p.draw(p.now = t); continue }
      p.now += gap * catchUp
      p.draw(p.now)
      moving = true
    }
    ticking = moving
    if (moving) requestAnimationFrame(tick)
  }
  const wake = () => { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick) } }

  // how far something has slid down the track that holds it: 0 as it stops, 1 as it lets go
  const wide = matchMedia('(min-width: 800px)')
  const along = (track, held) => {
    const t = track.getBoundingClientRect(), b = held.getBoundingClientRect()
    if (t.top > innerHeight) return 0
    if (root.scrollHeight - innerHeight - scrollY < 2) return 1
    return clamp((b.top - t.top) / ((t.height - b.height) * .95))
  }

  const dark = $('.pictures')
  const bar = $('.top')
  const onScroll = () => {
    const r = dark.getBoundingClientRect()
    bar.classList.toggle('night', r.top < bar.offsetHeight / 2 && r.bottom > bar.offsetHeight / 2)
    if (plates.length) wake()
  }
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)
  onScroll()

  if (!still) fetch(window.INK).then((r) => r.json()).then((ink) => {
    for (const fig of $$('.plate[data-ink]')) {
      const set = fig.closest('.set'), row = set.parentNode, card = $('.card', fig)
      const mates = $$('.plate', set), i = mates.indexOf(fig), lag = .3 / mates.length
      plates.push({ now: 0, draw: prepare($('.frame', fig), ink[fig.dataset.ink]), target: () => wide.matches
        ? clamp((along(row, set) - i * lag) / (1 - (mates.length - 1) * lag))      // side by side: one starts, then the next
        : along(fig, card) })
    }
    const stage = $('[data-stage]')
    plates.push({ now: 0, draw: prepare($('.frame', stage), ink[stage.dataset.stage]), target: () => along(stage, $('.hold', stage)) })
    for (const p of plates) p.draw(p.now = p.target())
    wake()
  }).catch(() => root.classList.remove('moves'))

  /* ---------- Dates: past ones go, the first screen says what is next ---------- */

  const asked = new URLSearchParams(location.search).get('now')
  const today = new Date(asked || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
  const stops = $$('[data-stops] > li').filter((li) => {
    if (!li.dataset.to || li.dataset.to >= today) return true
    $(`option[data-place="${li.dataset.place}"]`)?.toggleAttribute('data-past', true)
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

  /* ---------- The letter ---------- */

  const letter = $('[data-letter]')
  const f = letter.elements
  const sign = $('[data-sign]')
  const oops = $('[data-oops]')
  $$('option[data-past]').forEach((o) => o.remove())
  f.name.addEventListener('input', () => { sign.textContent = f.name.value || '\u00a0' })
  $$('[data-go]').forEach((a) => a.addEventListener('click', () => { f.place.value = a.dataset.go }))

  const age = (born) => { const [y, m, d] = born.split('-').map(Number), [Y, M, D] = today.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0) }
  const wrong = () => {
    const need = [['name', 'your name'], ['born', 'your date of birth'], ['email', 'your email'], ['story', 'what you’d like'], ['where', 'where you’d like it'], ['size', 'a rough size']]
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
    return `Hello Terrie,\n\nMy name is ${f.name.value.trim()}, I was born on ${born} and my email is ${f.email.value.trim()}.\n\nI’d like you to tattoo me in ${f.place.value}.\n\nThis is what I’d like, and the story behind it:\n${f.story.value.trim()}\n\nI’d like it on my ${f.where.value.trim()}, about ${f.size.value.trim()} cm wide.\n${f.more.value.trim() ? `\n${f.more.value.trim()}\n` : ''}\nSee you soon,\n${f.name.value.trim()}`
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
    location.href = `mailto:${letter.action.replace(/^mailto:/, '')}?subject=${encodeURIComponent(`Tattoo in ${f.place.value}: ${f.name.value.trim()}`)}&body=${encodeURIComponent(text())}`
  })
  letter.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'))
  $('[data-copy]').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(text()); e.target.textContent = 'Copied' } catch (err) { e.target.textContent = 'Couldn’t copy' }
  })
})()
