(() => {
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const ease = (t) => t * t * (3 - 2 * t)

  /* ---------- The pen. It uncovers the ink lifted from the real tattoo, stroke by stroke, in the order it was written ---------- */

  const pen = (id, [h, line, paths, long, [x, y, w, tall], level = [x + w / 2, y + tall / 2, w, tall, 0]], sharp) => {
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
    let zoom = 1
    const draw = (v, again) => {
      if (v === at && !again) return
      at = v
      if (!cv.clientWidth) return
      const W = sharp && ready ? img.naturalWidth : Math.round(Math.min(cv.clientWidth * zoom * devicePixelRatio, ready ? img.naturalWidth : 1800))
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
    return { sheet, cv, draw, load, again: (z = zoom) => { zoom = z; draw(at, true) }, level: [level[0] / 1000, level[1] / h, level[2] / 1000, level[3] / h, level[4]] }
  }

  /* ---------- Things that follow the scroll ---------- */

  const acts = []
  let ticking = false, last = 0
  const tick = (now) => {
    let moving = false
    const catchUp = 1 - Math.exp(-Math.min(120, Math.max(16, now - last)) / 85)        // the same pace on a slow phone as on a fast one
    last = now
    for (const p of acts) {
      const t = p.target(), gap = t - p.now
      if (Math.abs(gap) < .0006) { if (p.now !== t) p.draw(p.now = t); continue }
      p.now += gap * catchUp
      p.draw(p.now)
      moving = true
    }
    ticking = moving
    if (moving) requestAnimationFrame(tick)
  }
  const wake = () => { if (!ticking && acts.length) { ticking = true; last = performance.now(); requestAnimationFrame(tick) } }

  const near = new IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); e.target.load() } }), { rootMargin: '150% 0px' })

  // a line of writing fills the screen as it is written, level, as on the card. Then the view turns and pulls back, and it is on somebody's arm
  const scene = (el, ink) => {
    const hold = $('.hold', el), cam = $('.cam', el), img = $('img', cam), two = $('.two', el), line = pen(el.dataset.ink, ink)
    cam.append(line.sheet)
    el.load = line.load
    near.observe(el)
    const [cx, cy, iw, ih, turn] = line.level
    let W, H, w, h, far, close, part, home, warm = false
    const size = () => {
      W = hold.clientWidth; H = hold.clientHeight; w = cam.offsetWidth; h = cam.offsetHeight
      const inside = (room, all, c) => all < room ? (room - all) / 2 : clamp(room / 2 - c * all, room - all, 0)
      home = [inside(W, w, cx), inside(H, h, +el.dataset.show)]
      far = Math.max(1, Math.min(W * (W < 800 ? .9 : .84) / (iw * w), H * .56 / (ih * h)))
      // a long line on a narrow screen: come in close and follow the pen
      close = Math.min(H * .12 / (ih * h), far * 2)
      if (close < far * 1.2) close = far
      part = Math.min(1, W * .9 / (iw * w * close))
      cam.style.left = cam.style.top = 0
      line.again(close)
    }
    const draw = (p) => {
      if (p > 0 && !warm) { warm = true; img.decode().catch(() => {}) }        // ready before it is needed
      const written = clamp(p / (close > far ? .36 : .42))
      line.draw(written)
      const open = close > far ? ease(clamp((p - .36) / .1)) : 1, back = ease(clamp((p - .5) / .36))
      const s = open < 1 ? close ** (1 - open) * far ** open : far ** (1 - back)
      const along = (clamp(written - part * .25, part / 2, 1 - part / 2) - .5) * iw * w * s * (1 - open)
      const x = W / 2 - along + (home[0] + cx * w - W / 2) * back, y = H * .44 + (home[1] + cy * h - H * .44) * back
      cam.style.transform = `translate3d(${x}px,${y}px,0) rotate(${turn * (1 - back)}deg) scale(${s}) translate(${-cx * w}px,${-cy * h}px)`
      const soak = clamp((p - .5) / .3)
      img.style.opacity = soak > 0 ? 1 : 0
      if (soak > 0 && soak < 1) {
        const across = (.12 + 4.8 * soak ** 1.8) * Math.max(w, h)
        img.style.webkitMaskImage = img.style.maskImage = 'url(img/wash.webp)'
        img.style.webkitMaskSize = img.style.maskSize = `${across}px ${across}px`
        img.style.webkitMaskPosition = img.style.maskPosition = `${cx * w - across / 2}px ${cy * h - across / 2}px`
      } else img.style.webkitMaskImage = img.style.maskImage = 'none'
      line.sheet.style.opacity = 1 - ease(clamp((p - .76) / .1))
      const slap = clamp((p - .86) / .035)
      two.style.opacity = slap
      two.style.scale = 1.25 - .25 * slap
    }
    img.style.webkitMaskRepeat = img.style.maskRepeat = 'no-repeat'
    size()
    const act = { now: 0, draw, again: () => { size(); draw(act.now) }, target: () => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - H)) } }
    return act
  }

  // a drawing is drawn once, as it comes up the screen, and stays
  const margin = (el, ink) => {
    const line = pen(el.dataset.drawn, ink)
    let far = 0
    line.cv.style.cssText = ''
    el.replaceChildren(line.cv)
    el.load = line.load
    near.observe(el)
    return { now: 0, draw: line.draw, again: line.again, target: () => { const r = el.getBoundingClientRect(); return far = Math.max(far, clamp((innerHeight * .92 - r.top) / (innerHeight * .4 + r.height * .6))) } }
  }

  /* ---------- The top bar comes back when you scroll up ---------- */

  let was = scrollY
  const onScroll = () => {
    const y = scrollY
    root.classList.toggle('past', y > innerHeight * .9)
    if (Math.abs(y - was) > 6) { root.classList.toggle('back', y < was); was = y }
    wake()
  }
  addEventListener('scroll', onScroll, { passive: true })
  let wide = innerWidth
  addEventListener('resize', () => { const turn = innerWidth !== wide; wide = innerWidth; for (const p of acts) if (turn || innerWidth > 799) p.again(); onScroll() })
  onScroll()

  if (!still) fetch(window.INK).then((r) => r.json()).then((ink) => {
    for (const el of $$('.scene')) acts.push(scene(el, ink[el.dataset.ink]))
    for (const el of $$('[data-drawn]')) acts.push(margin(el, ink[el.dataset.drawn]))
    for (const p of acts) p.draw(p.now = p.target())
    wake()
  }).catch(() => root.classList.remove('moves'))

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
  shots.forEach((a, i) => a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(i); look.showModal() }))
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => show(at + +b.dataset.step)))
  $('[data-shut]').addEventListener('click', () => look.close())
  look.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) show(at + d) })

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

  /* ---------- Booking ---------- */

  const letter = $('[data-letter]')
  const f = letter.elements
  const oops = $('[data-oops]')
  $$('option[data-past]').forEach((o) => o.remove())
  f.for.addEventListener('input', () => f.for.style.setProperty('--fs', `${Math.min(15, 205 / Math.max(1, f.for.value.length))}vw`))
  $$('[data-go]').forEach((a) => a.addEventListener('click', () => { f.place.value = a.dataset.go }))

  const age = (born) => { const [y, m, d] = born.split('-').map(Number), [Y, M, D] = today.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0) }
  const wrong = () => {
    const need = [['for', 'who it’s for'], ['story', 'what you’d like'], ['where', 'where you’d like it'], ['size', 'a rough size'], ['name', 'your name'], ['email', 'your email'], ['born', 'your date of birth']]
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
    const more = f.more.value.trim()
    return `Hello Terrie,\n\nMy tattoo is for ${f.for.value.trim()}.\n\n${f.story.value.trim()}\n\nWhere: ${f.where.value.trim()}\nWidth: about ${f.size.value.trim()} cm\nCity: ${f.place.value}\n${more ? `\n${more}\n` : ''}\nName: ${f.name.value.trim()}\nDate of birth: ${born}\nEmail: ${f.email.value.trim()}`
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
