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

  /* ---------- The drawings. Each plays once by itself when it comes into view, and always finishes ---------- */

  const acts = []
  const play = (el, act, ms, wait = 0) => {
    acts.push(act)
    act.draw(act.now = 0)
    const start = () => {
      act.again()          // it may have been hidden when it was first measured
      const t0 = performance.now() + wait
      const step = (t) => { act.draw(act.now = clamp((t - t0) / ms)); if (act.now < 1) requestAnimationFrame(step); else el.classList.add('done') }
      requestAnimationFrame(step)
    }
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); act.load() } }, { rootMargin: '120% 0px' })
    near.observe(el)
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); Promise.race([act.load(), new Promise((ok) => setTimeout(ok, 1500))]).then(start) } }, { threshold: .3 })
    seen.observe(el)
  }

  // a line of writing fills the screen as it is written, level, as on the card. Then the view turns and pulls back, and it is on somebody's arm
  const scene = (el, ink) => {
    const hold = $('.hold', el), cam = $('.cam', el), img = $('img', cam), two = $('.two', el), tile = 'px' in el.dataset, line = pen(el.dataset.ink, ink)
    cam.append(line.sheet)
    const [cx, cy, iw, ih, turn] = line.level
    let W, H, w, h, far, close, part, home
    const size = () => {
      W = hold.clientWidth; H = hold.clientHeight; w = cam.offsetWidth; h = cam.offsetHeight
      const inside = (room, all, c) => all < room ? (room - all) / 2 : clamp(room / 2 - c * all, room - all, 0)
      home = tile ? [(W - w) * el.dataset.px, (H - h) * el.dataset.py] : [inside(W, w, cx), inside(H, h, +el.dataset.show)]
      far = Math.max(1, Math.min(W * (W < 800 ? .9 : .84) / (iw * w), H * .56 / (ih * h)))
      if (tile) far = Math.min(far, 1.45)          // the line stays fine
      // a long line on a narrow screen: come in close and follow the pen
      close = Math.min(H * .12 / (ih * h), far * 2)
      if (tile || close < far * 1.2) close = far
      part = Math.min(1, W * .9 / (iw * w * close))
      cam.style.left = cam.style.top = 0
      line.again(close)
    }
    const draw = (p) => {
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
      if (!two) return
      const slap = clamp((p - .86) / .035)
      two.style.opacity = slap
      two.style.scale = 1.25 - .25 * slap
    }
    img.style.webkitMaskRepeat = img.style.maskRepeat = 'no-repeat'
    size()
    const act = { now: 0, draw, again: () => { size(); draw(act.now) }, load: () => Promise.all([line.load(), img.decode().catch(() => {})]) }
    return act
  }

  const margin = (el, ink) => {
    const line = pen(el.dataset.drawn, ink)
    line.cv.style.cssText = ''
    el.replaceChildren(line.cv)
    return { draw: line.draw, again: line.again, load: line.load }
  }

  // headlines are drawn as you reach them
  const heads = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) { heads.unobserve(e.target); e.target.classList.add('go') } }), { rootMargin: '0px 0px -6% 0px' })
  $$('.big').forEach((e) => heads.observe(e))
  // once drawn, a headline is a plain drawing, with nothing left to repaint
  const whole = (rect) => rect.closest('.big').querySelector('g').removeAttribute('mask')
  document.addEventListener('animationend', (e) => { if (e.animationName === 'whole') whole(e.target) })
  document.getAnimations?.().forEach((a) => { if (a.animationName === 'whole' && a.playState === 'finished') whole(a.effect.target) })

  let wide = innerWidth
  addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; for (const a of acts) a.again() })
  if (!still) fetch(window.INK, { signal: AbortSignal.timeout?.(8000) }).then((r) => r.json()).then((ink) => {
    for (const el of $$('.scene')) play(el, scene(el, ink[el.dataset.ink]), 3200)
    for (const wall of $$('.wall')) $$('[data-ink]', wall).forEach((el, i) => play(el, scene(el, ink[el.dataset.ink]), el.parentElement.matches('.large') ? 3000 : 2400, i * 160))
    for (const el of $$('[data-drawn]')) play(el, margin(el, ink[el.dataset.drawn]), 1500)
  }).catch(() => root.classList.remove('moves'))

  /* ---------- The bar, and its menu on a phone ---------- */

  new IntersectionObserver(([e]) => root.classList.toggle('past', !e.isIntersecting), { rootMargin: '-64px 0px 0px' }).observe($('.poster'))
  const menu = $('.menu')
  const shut = () => { menu.open = false }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('a')) shut() })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { shut(); $('summary', menu).focus() } })

  /* ---------- See more ---------- */

  $('[data-more]').addEventListener('click', (e) => {
    const more = $('#more')
    more.classList.add('open')
    e.currentTarget.parentElement.remove()
    $('a', more).focus({ preventScroll: true })
  })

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
