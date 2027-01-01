(() => {
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const ease = (t) => t * t * (3 - 2 * t)

  /* ---------- The pen. It uncovers the ink lifted from the real tattoo, stroke by stroke, in the order it was written ---------- */

  const pen = (id, [h, line, paths, long, [x, y, w, tall]], sharp) => {
    const sheet = document.createElement('div'), cv = document.createElement('canvas'), cx = cv.getContext('2d')
    sheet.className = 'ink'
    sheet.setAttribute('aria-hidden', 'true')
    cv.style.cssText = `left:${x / 10}%;top:${y / h * 100}%;width:${w / 10}%;height:${tall / h * 100}%`
    sheet.append(cv)
    const marks = paths.map((d) => new Path2D(d))
    const len = long.map((l) => Math.max(12, l)), sum = len.reduce((a, b) => a + b, 0)
    let run = 0
    const spans = len.map((l) => [run / sum, (run += l) / sum])
    const img = new Image()
    let ready = false, asked, at = -1
    const draw = (v, again) => {
      if (v === at && !again) return
      at = v
      if (!cv.clientWidth) return
      const W = sharp && ready ? img.naturalWidth : Math.round(Math.min(cv.clientWidth * devicePixelRatio, ready ? img.naturalWidth : 1800))
      const H = Math.round(W * tall / w)
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
      cx.setTransform(1, 0, 0, 1, 0, 0)
      cx.globalCompositeOperation = 'source-over'
      cx.clearRect(0, 0, W, H)
      if (v <= 0) return
      if (v < 1 || !ready) {
        const k = W / w
        cx.setTransform(k, 0, 0, k, -x * k, -y * k)
        cx.lineCap = cx.lineJoin = 'round'
        cx.strokeStyle = '#15110f'
        cx.lineWidth = ready ? line * 3.2 : line * .8          // without the lifted ink, the traced line does the job
        for (let i = 0; i < marks.length; i++) {
          const part = clamp((v - spans[i][0]) / (spans[i][1] - spans[i][0]))
          if (!part) break
          cx.setLineDash(part < 1 ? [long[i] * part, 1e5] : [])
          cx.stroke(marks[i])
        }
        if (!ready) return
        cx.setTransform(1, 0, 0, 1, 0, 0)
        cx.globalCompositeOperation = 'source-in'
      }
      cx.imageSmoothingQuality = 'high'
      cx.drawImage(img, 0, 0, W, H)
    }
    const load = () => asked ??= (img.src = `img/ink-${id}.webp`, img.decode().then(() => { ready = true; draw(at, true) }, () => {}))
    return { sheet, cv, draw, load, again: () => draw(at, true), middle: [(x + w / 2) / 1000, (y + tall / 2) / h], shape: w / tall }
  }

  /* ---------- First screen: the line is written large across the page, then lands on the arm ---------- */

  const intro = () => {
    const line = pen('champagne', window.LINE, true), { cv } = line
    $('.hero .ink').replaceWith(line.sheet)
    let landed = false, began = 0, timer
    const place = () => {
      cv.style.transform = 'none'
      const box = cv.getBoundingClientRect()
      const k = Math.min(innerWidth * .88 / (box.width * 1.02), 2.4)
      cv.style.transform = `translate(${innerWidth / 2 - box.left - box.width / 2}px,${innerHeight * .46 - box.top - box.height / 2}px) rotate(-16deg) scale(${k})`
    }
    const land = () => {
      if (landed) return
      landed = true
      clearTimeout(timer)
      line.draw(1)
      cv.getBoundingClientRect()
      root.classList.add('land')
      cv.style.transform = 'none'
      for (const e of hurry) removeEventListener(e, land)
      const landing = Promise.allSettled(document.getAnimations().map((a) => a.finished))          // however long that takes on this machine
      Promise.race([landing, new Promise((ok) => setTimeout(ok, 6000))]).then(() => { root.classList.remove('intro', 'land'); line.sheet.remove() })
      try { sessionStorage.setItem('seen', '1') } catch (e) {}
    }
    const hurry = ['wheel', 'touchmove', 'keydown', 'pointerdown']
    for (const e of hurry) addEventListener(e, land, { passive: true })
    timer = setTimeout(land, 3000)                            // a slow connection gets the photograph, not a wait
    place()
    line.load().then(() => {
      if (landed) return
      clearTimeout(timer)
      const write = (now) => {
        if (landed) return
        began ||= now
        const t = clamp((now - began) / 2500)
        line.draw(t * .8 + ease(t) * .2)
        if (t < 1) requestAnimationFrame(write)
        else timer = setTimeout(land, 420)
      }
      requestAnimationFrame(write)
    })
  }

  if (root.classList.contains('intro')) requestAnimationFrame(intro)

  /* ---------- Every other tattoo: held still while you scroll. Drawn, a pause, then the photograph soaks through ---------- */

  const plates = []

  const near = new IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); e.target.load() } }), { rootMargin: '150% 0px' })

  const prepare = (holder, id, ink) => {
    const img = $('img', holder)
    const line = pen(id, ink)
    img.parentNode.after(line.sheet)
    holder.load = line.load
    near.observe(holder)
    // the photograph soaks outwards from the middle of the ink
    const [cx, cy] = line.middle, long = clamp(line.shape, .8, 1.7)
    img.style.cssText += ';mask-repeat:no-repeat;-webkit-mask-repeat:no-repeat'
    img.style.opacity = 0
    let warm = false
    const draw = (p) => {
      if (p > 0 && !warm) { warm = true; img.decode().catch(() => {}) }        // ready before it is needed
      line.draw(clamp(p / .5))
      const soak = clamp((p - .6) / .34)
      img.style.opacity = ease(clamp(soak * 3))
      if (soak > 0 && soak < 1) {
        const W = img.clientWidth, H = img.clientHeight, size = (.25 + 4.6 * soak ** 1.7) * Math.max(W, H)
        img.style.webkitMaskImage = img.style.maskImage = 'url(img/wash.webp)'
        img.style.webkitMaskSize = img.style.maskSize = `${size * long}px ${size}px`
        img.style.webkitMaskPosition = img.style.maskPosition = `${cx * W - size * long / 2}px ${cy * H - size / 2}px`
      } else img.style.webkitMaskImage = img.style.maskImage = 'none'
      line.sheet.style.opacity = 1 - ease(clamp((p - .84) / .14))
    }
    draw.again = line.again
    return draw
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
  addEventListener('resize', () => { onScroll(); for (const p of plates) p.draw.again() })
  onScroll()

  if (!still) fetch(window.INK).then((r) => r.json()).then((ink) => {
    for (const fig of $$('.plate[data-ink]')) {
      const set = fig.closest('.set'), row = set.parentNode, card = $('.card', fig)
      const mates = $$('.plate', set), i = mates.indexOf(fig), lag = .3 / mates.length
      plates.push({ now: 0, draw: prepare($('.frame', fig), fig.dataset.ink, ink[fig.dataset.ink]), target: () => wide.matches
        ? clamp((along(row, set) - i * lag) / (1 - (mates.length - 1) * lag))      // side by side: one starts, then the next
        : along(fig, card) })
    }
    const stage = $('[data-stage]')
    plates.push({ now: 0, draw: prepare($('.frame', stage), stage.dataset.stage, ink[stage.dataset.stage]), target: () => along(stage, $('.hold', stage)) })
    // a drawing in the margin is drawn once, as it comes up the screen, and stays
    for (const el of $$('[data-drawn]')) {
      const line = pen(el.dataset.drawn, ink[el.dataset.drawn])
      let far = 0
      line.cv.style.cssText = 'inset:0;width:100%;height:100%'
      el.replaceChildren(line.sheet)
      el.load = line.load
      near.observe(el)
      const draw = (v) => line.draw(v)
      draw.again = line.again
      plates.push({ now: 0, draw, target: () => { const r = el.getBoundingClientRect(); return r.height ? far = Math.max(far, clamp((innerHeight * .9 - r.top) / (innerHeight * .35 + r.height * .6))) : 0 } })
    }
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
