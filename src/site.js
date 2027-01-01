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

  /* ---------- Every other tattoo: drawn as you scroll, then the photograph comes up underneath ---------- */

  const plates = []
  const ease = (t) => t * t * (3 - 2 * t)

  const prepare = (holder, [h, line, paths], white) => {
    const img = $('img', holder)
    const g = svg('svg', { class: 'ink', viewBox: `0 0 1000 ${h}`, 'stroke-width': line, 'aria-hidden': 'true' })
    const ps = paths.map((d) => { const p = svg('path', { d, pathLength: 1 }); p.style.cssText = 'stroke-dasharray:1 2;stroke-dashoffset:1;visibility:hidden'; g.append(p); return p })
    img.parentNode.after(g)
    const len = ps.map((p) => Math.max(12, p.getTotalLength()))
    const sum = len.reduce((a, b) => a + b, 0)
    let run = 0
    const spans = len.map((l) => { const s = [run / sum, (run += l) / sum]; return s })
    const shown = ps.map(() => 0)
    img.style.opacity = 0
    return (p) => {
      const w = clamp(p / .66)
      spans.forEach(([a, b], i) => {
        const v = clamp((w - a) / (b - a))
        if (v === shown[i]) return
        shown[i] = v
        ps[i].style.visibility = v ? 'visible' : 'hidden'
        ps[i].style.strokeDashoffset = 1 - v
      })
      img.style.opacity = ease(clamp((p - .62) / .28))
      g.style.opacity = white ? 1 - ease(clamp((p - .62) / .2)) : 1 - ease(clamp((p - .88) / .12))
    }
  }

  let ticking = false
  const tick = () => {
    let moving = false
    for (const p of plates) {
      const t = p.target()
      const gap = t - p.now
      if (Math.abs(gap) < .0008) { if (p.now !== t) p.draw(p.now = t); continue }
      p.now += gap * .14
      p.draw(p.now)
      moving = true
    }
    ticking = moving
    if (moving) requestAnimationFrame(tick)
  }
  const wake = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick) } }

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
      const box = $('.frame', fig)
      const r = box.getBoundingClientRect()
      if (!ink[fig.dataset.ink] || r.top < innerHeight) continue        // already on screen: leave the photograph alone
      const draw = prepare(box, ink[fig.dataset.ink], !!fig.closest('.pictures'))
      plates.push({ now: 0, draw, target: () => {
        const q = box.getBoundingClientRect()
        // finished by the time it sits in the middle, or sooner if the page ends first
        const left = root.scrollHeight - innerHeight - scrollY
        const end = Math.max(innerHeight * .52 - q.height / 2, q.top - left)
        const start = Math.max(innerHeight * .92, end + 1)
        return clamp((start - q.top) / (start - end))
      } })
    }
    const stage = $('[data-stage]')
    if (stage.getBoundingClientRect().top > innerHeight) {
      const frame = $('.frame', stage)
      const fit = document.createElement('div')
      fit.className = 'fit'
      fit.append(...frame.childNodes)
      frame.append(fit)
      stage.classList.add('live')
      const draw = prepare(fit, ink[stage.dataset.stage], true)
      plates.push({ now: 0, draw, target: () => {
        const q = stage.getBoundingClientRect()
        return clamp((innerHeight * .35 - q.top) / (q.height - innerHeight * .85))
      } })
    }
    wake()
  }).catch(() => {})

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

  /* ---------- Try it on. One unit on the arm is one millimetre. ---------- */

  const tryout = $('#try')
  const limb = $('#limb')
  tryout.hidden = false
  const ARM = {
    edge: [
      'M-10 31C22 21 62 20 104 29C146 38 186 46 226 48C241 48.500 251 44 262 35C276 23 292 12 312 5C324 1 336 4 337 11C338 18 330 23 321 28C310 34 302 41 297 50',
      'M297 50C312 47 330 45 352 45',
      'M-10 126C30 135 72 134 118 123C158 113 196 105 230 104C250 104 268 111 288 115C310 119 330 118 352 116',
    ],
    soft: [
      'M229 55C233 68 233.500 84 230 98', 'M236 54C240.500 68 241 85 237 99',
      'M296 52C276 58 262 74 259 101', 'M300 72C316 78 332 80 350 79', 'M301 62C318 64 334 64 350 61',
      'M8 46C15 62 15 92 6 112',
    ],
  }
  const state = { mode: 'sample', cm: 10, x: 140, y: 74, turn: 0, art: null }
  const art = { sample: { w: 768, h: 130, paths: strokes.map((p) => p.getAttribute('d')), line: 4.7, sample: true } }
  const on = svg('g', { class: 'words-on', tabindex: 0, role: 'group', 'aria-label': 'The handwriting. Drag it, or use the arrow keys, to move it along the arm.' })
  const ruler = svg('g')
  const build = () => {
    const slim = limb.parentNode.clientWidth < 560
    limb.setAttribute('viewBox', slim ? '92 -6 262 142' : '-10 -6 362 148')
    const g = svg('g', { class: 'limb' })
    ARM.edge.forEach((d) => g.append(svg('path', { d })))
    ARM.soft.forEach((d) => g.append(svg('path', { d, class: 'soft' })))
    limb.replaceChildren(g, ruler, on)
    state.slim = slim
    place()
  }
  const zone = () => state.x < 62 ? 'inner forearm, near the elbow' : state.x < 176 ? 'inner forearm' : state.x < 212 ? 'inner forearm, just above the wrist' : state.x < 246 ? 'wrist' : 'palm'
  const nice = (n) => String(n).replace('.5', '½').replace(/^0½/, '½')
  function place() {
    const a = art[state.mode]
    on.replaceChildren()
    ruler.replaceChildren()
    const mm = state.cm * 10
    const read = $('[data-read]')
    if (!a) { read.textContent = state.mode === 'write' ? 'Write something and it appears on the arm.' : 'Choose a photo of the note and it appears on the arm.'; return }
    const long = Math.max(a.w, a.h)
    const k = mm / long
    const W = a.w * k, H = a.h * k
    const across = state.turn ? H : W, down = state.turn ? W : H
    state.x = clamp(state.x, (state.slim ? 96 : 0) + Math.min(across / 2, 60), 262 - Math.min(across / 2, 40))
    state.y = clamp(state.y, 34 + Math.min(down / 2, 30), 120 - Math.min(down / 2, 30))
    const g = svg('g', { transform: `translate(${state.x} ${state.y}) rotate(${state.turn ? 90 : 0})` })
    g.append(svg('rect', { class: 'hit', x: -W / 2 - 5, y: -H / 2 - 5, width: W + 10, height: H + 10 }))
    if (a.sample) {
      const s = svg('g', { class: 'line', 'stroke-width': Math.max(a.line, .55 / k), transform: `scale(${k}) rotate(-16) translate(-476 -331)` })
      a.paths.forEach((d) => s.append(svg('path', { d })))
      g.append(s)
    } else g.append(svg('image', { href: a.url, x: -W / 2, y: -H / 2, width: W, height: H }))
    on.append(g)
    const ry = clamp(state.y + down / 2 + 8, 0, 130)
    const l = state.x - across / 2, r = state.x + across / 2
    if (!state.turn) {
      ruler.append(svg('path', { class: 'ruler', d: `M${l} ${ry - 2}v4M${l} ${ry}H${r}M${r} ${ry - 2}v4` }))
      const t = svg('text', { x: state.x, y: ry + 8, 'text-anchor': 'middle' })
      t.textContent = `${nice(state.cm)} cm`
      ruler.append(t)
    }
    $('[data-cm]').textContent = `${nice(state.cm)} cm`
    read.textContent = `About ${nice(state.cm)} cm, ${zone()}, ${state.turn ? 'reading round the arm' : 'reading along the arm'}.`
  }

  const toLimb = (e) => { const m = limb.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m) }
  let grab = null
  on.addEventListener('pointerdown', (e) => { const p = toLimb(e); grab = { x: p.x - state.x, y: p.y - state.y }; on.setPointerCapture(e.pointerId); e.preventDefault(); on.focus({ preventScroll: true }) })
  on.addEventListener('pointermove', (e) => { if (!grab) return; const p = toLimb(e); state.x = p.x - grab.x; state.y = p.y - grab.y; place() })
  for (const ev of ['pointerup', 'pointercancel']) on.addEventListener(ev, () => { grab = null })
  on.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key]
    if (d) { state.x += d[0]; state.y += d[1]; place(); e.preventDefault() }
  })
  $('[data-size]').addEventListener('input', (e) => { state.cm = +e.target.value; place() })
  $('[data-turn]').addEventListener('click', () => { state.turn ^= 1; place() })

  // the pad
  const pad = $('[data-pad]'), canvas = $('canvas', pad), pen = canvas.getContext('2d', { willReadFrequently: true })
  const hint = $('[data-hint]'), file = $('[data-file]'), dark2 = $('[data-dark]'), level = $('[data-level]')
  let lines2 = [], photo = null, box = null

  // trims transparent edges and returns something the arm can wear
  const trim = (c) => {
    const { width: w, height: h } = c
    const px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data
    const col = new Uint16Array(w), row = new Uint16Array(h)
    for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (px[i] > 110) { col[x]++; row[y]++ }
    const first = (a) => a.findIndex((n) => n > 1), last = (a) => a.length - 1 - [...a].reverse().findIndex((n) => n > 1)
    if (first(col) < 0 || first(row) < 0) return null
    const x = Math.max(0, first(col) - 3), y = Math.max(0, first(row) - 3), W = Math.min(w, last(col) + 4) - x, H = Math.min(h, last(row) + 4) - y
    const o = document.createElement('canvas')
    o.width = W; o.height = H
    o.getContext('2d').drawImage(c, -x, -y)
    return { w: W, h: H, url: o.toDataURL() }
  }

  const drawLines = (ctx, scale) => {
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = '#15110f'
    ctx.lineWidth = 2.6 * scale
    for (const l of lines2) {
      ctx.beginPath()
      ctx.moveTo(l[0][0] * scale, l[0][1] * scale)
      if (l.length === 1) ctx.lineTo(l[0][0] * scale + .1, l[0][1] * scale)
      for (let i = 1; i < l.length; i++) {
        const [a, b] = [l[i], l[i + 1] || l[i]]
        ctx.quadraticCurveTo(a[0] * scale, a[1] * scale, (a[0] + b[0]) / 2 * scale, (a[1] + b[1]) / 2 * scale)
      }
      ctx.stroke()
    }
  }
  const sizePad = () => {
    const d = Math.min(2, devicePixelRatio || 1)
    canvas.style.height = ''
    canvas.width = canvas.clientWidth * d
    canvas.height = (photo ? canvas.clientWidth * photo.height / photo.width : 190) * d
    canvas.style.height = photo ? `${canvas.clientWidth * photo.height / photo.width}px` : ''
    paint()
  }
  const paint = () => {
    const d = canvas.width / canvas.clientWidth
    pen.clearRect(0, 0, canvas.width, canvas.height)
    if (state.mode === 'photo' && photo) {
      pen.drawImage(photo, 0, 0, canvas.width, canvas.height)
      if (box) {
        const [x, y, w, h] = box.map((v, i) => v * (i % 2 ? canvas.height : canvas.width))
        pen.fillStyle = 'rgba(14,12,12,.55)'
        pen.beginPath(); pen.rect(0, 0, canvas.width, canvas.height); pen.rect(x, y, w, h); pen.fill('evenodd')
        pen.strokeStyle = '#b30a33'; pen.lineWidth = 2 * d; pen.strokeRect(x, y, w, h)
      }
    } else drawLines(pen, d)
  }

  // the tails of the line above and specks of dust are not part of the words
  const tidy = (p, w, h) => {
    const seen = new Uint8Array(w * h), marks = []
    let all = 0
    for (let s = 0; s < seen.length; s++) {
      if (seen[s] || p[s * 4 + 3] < 40) continue
      const mark = [s]
      let edge = false
      seen[s] = 1
      for (let n = 0; n < mark.length; n++) {
        const i = mark[n], x = i % w, y = (i - x) / w
        if (x < 2 || y < 2 || x > w - 3 || y > h - 3) edge = true
        for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) {
          const q = b * w + a
          if (!seen[q] && p[q * 4 + 3] >= 40) { seen[q] = 1; mark.push(q) }
        }
      }
      all += mark.length
      marks.push([mark, edge])
    }
    for (const [mark, edge] of marks) if (mark.length < 12 || (edge && mark.length < all * .12)) for (const i of mark) p[i * 4 + 3] = 0
  }

  // lifts ink off paper: whatever is darker than the paper around it
  const lift = () => {
    if (!photo) return
    const [bx, by, bw, bh] = box || [0, 0, 1, 1]
    const sw = bw * photo.width, sh = bh * photo.height
    if (sw < 8 || sh < 8) return
    const k = Math.min(2, 1100 / Math.max(sw, sh))
    const w = Math.round(sw * k), h = Math.round(sh * k)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(photo, bx * photo.width, by * photo.height, sw, sh, 0, 0, w, h)
    const im = x.getImageData(0, 0, w, h), p = im.data
    const grey = new Float32Array(w * h), sum = new Float64Array((w + 1) * (h + 1))
    for (let i = 0; i < grey.length; i++) grey[i] = p[i * 4] * .3 + p[i * 4 + 1] * .5 + p[i * 4 + 2] * .2
    for (let yy = 0; yy < h; yy++) for (let xx = 0, r = 0; xx < w; xx++) { r += grey[yy * w + xx]; sum[(yy + 1) * (w + 1) + xx + 1] = sum[yy * (w + 1) + xx + 1] + r }
    const R = Math.max(10, Math.round(Math.min(w, h) / 7))
    const lo = .3 - level.value / 100 * .26
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const x0 = Math.max(0, xx - R), x1 = Math.min(w, xx + R + 1), y0 = Math.max(0, yy - R), y1 = Math.min(h, yy + R + 1)
      const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0))
      const i = yy * w + xx, a = clamp(((mean - grey[i]) / (mean + 1) - lo) / .1)
      p[i * 4] = 21; p[i * 4 + 1] = 17; p[i * 4 + 2] = 15; p[i * 4 + 3] = a * 255
    }
    tidy(p, w, h)
    x.putImageData(im, 0, 0)
    art.photo = trim(c)
    place()
    if (!art.photo) $('[data-read]').textContent = 'No ink found there. Try a tighter box, or move the ink slider.'
  }

  let stroke = null
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height] }
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y, w, h] = spot(e)
    canvas.setPointerCapture(e.pointerId)
    if (state.mode === 'photo') { if (photo) stroke = [x / w, y / h] } else { stroke = [[x, y]]; lines2.push(stroke); hint.hidden = true; paint() }
    e.preventDefault()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!stroke) return
    const [x, y, w, h] = spot(e)
    if (state.mode === 'photo') {
      const px = clamp(x / w), py = clamp(y / h)
      box = [Math.min(px, stroke[0]), Math.min(py, stroke[1]), Math.abs(px - stroke[0]), Math.abs(py - stroke[1])]
    } else for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [a, b] = spot(q); stroke.push([a, b]) }
    paint()
  })
  const lifted = () => {
    if (!stroke) return
    stroke = null
    if (state.mode === 'photo') { if (box && (box[2] < .03 || box[3] < .02)) box = null; paint(); lift(); return }
    const c = document.createElement('canvas')
    c.width = canvas.clientWidth * 3; c.height = canvas.clientHeight * 3
    drawLines(c.getContext('2d'), 3)
    art.write = trim(c)
    place()
  }
  canvas.addEventListener('pointerup', lifted)
  canvas.addEventListener('pointercancel', lifted)

  const setMode = (m) => {
    state.mode = m
    $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m))
    pad.hidden = m === 'sample' || (m === 'photo' && !photo)
    pad.classList.toggle('pic', m === 'photo')
    dark2.hidden = m !== 'photo' || !photo
    hint.hidden = m === 'write' && lines2.length > 0
    hint.textContent = m === 'photo' ? 'Drag a box round the words you want.' : 'Write here'
    $('[data-clear]').textContent = m === 'photo' ? 'Choose another photo' : 'Start again'
    if (!pad.hidden) { const keep = photo; if (m === 'write') photo = null; sizePad(); photo = keep }
    place()
  }
  $$('[data-mode]').forEach((b) => b.addEventListener('click', () => { setMode(b.dataset.mode); if (b.dataset.mode === 'photo' && !photo) file.click() }))
  $('[data-clear]').addEventListener('click', () => { if (state.mode === 'photo') { file.value = ''; file.click(); return } lines2 = []; art.write = null; hint.hidden = false; paint(); place() })
  level.addEventListener('input', lift)
  file.addEventListener('change', async () => {
    const f = file.files[0]
    if (!f) return
    try {
      const b = await createImageBitmap(f, { imageOrientation: 'from-image' })
      const k = Math.min(1, 2400 / Math.max(b.width, b.height))
      photo = document.createElement('canvas')
      photo.width = Math.round(b.width * k); photo.height = Math.round(b.height * k)
      photo.getContext('2d').drawImage(b, 0, 0, photo.width, photo.height)
      box = null
      setMode('photo')
      lift()
    } catch (e) { photo = null; setMode('photo'); $('[data-read]').textContent = 'That picture wouldn’t open. Try a JPG, a PNG or a screenshot.' }
  })

  const snapshot = () => new Promise((done, fail) => {
    const c = limb.cloneNode(true)
    const [x, y, w, h] = limb.getAttribute('viewBox').split(' ').map(Number)
    c.setAttribute('xmlns', SVG); c.setAttribute('width', w * 5); c.setAttribute('height', h * 5)
    c.prepend(Object.assign(svg('style'), { textContent: '.limb,.line{fill:none;stroke:#15110f;stroke-linecap:round;stroke-linejoin:round}.limb{stroke-width:1}.soft{stroke:#b9b0ab;stroke-width:.7}.hit{display:none}.ruler{stroke:#b30a33;stroke-width:.6;fill:none}text{font:7px Courier,monospace;fill:#b30a33;stroke:#fff;stroke-width:3;paint-order:stroke}' }), svg('rect', { x, y, width: w, height: h, fill: '#fff' }))
    const im = new Image()
    im.onload = () => { const o = document.createElement('canvas'); o.width = w * 5; o.height = h * 5; o.getContext('2d').drawImage(im, 0, 0); o.toBlob(done, 'image/png') }
    im.onerror = fail
    im.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(c))
  })
  $('[data-save]').addEventListener('click', async () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await snapshot())
    a.download = 'my-tattoo-idea.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  })
  let wasWide = limb.parentNode.clientWidth
  addEventListener('resize', () => { const w = limb.parentNode.clientWidth; if (w === wasWide) return; wasWide = w; build(); if (!pad.hidden) setMode(state.mode) })
  build()

  /* ---------- The letter ---------- */

  const letter = $('[data-letter]')
  const f = letter.elements
  const sign = $('[data-sign]')
  const oops = $('[data-oops]')
  $$('option[data-past]').forEach((o) => o.remove())
  f.name.addEventListener('input', () => { sign.textContent = f.name.value || '\u00a0' })
  $$('[data-go]').forEach((a) => a.addEventListener('click', () => { f.place.value = a.dataset.go }))
  $('[data-use]').addEventListener('click', () => { f.where.value = zone(); f.size.value = state.cm })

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
