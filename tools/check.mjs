// Opens the built site in a real browser and tries everything a visitor can do.
//
//     node build.mjs && node tools/check.mjs      needs Playwright; about 25 seconds

import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const { chromium } = createRequire(import.meta.url)('playwright')

const dist = new URL('../dist/', import.meta.url)
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2', jpg: 'image/jpeg', png: 'image/png' }
const server = createServer(async (q, r) => {
  const path = new URL(q.url, 'http://x').pathname.replace(/^\/tattoo\//, '') || 'index.html'
  try { const d = await readFile(new URL(path, dist)); r.writeHead(200, { 'content-type': types[path.split('.').pop()] }); r.end(d) } catch { r.writeHead(404); r.end() }
}).listen(0)
await new Promise((ok) => server.on('listening', ok))
const home = `http://localhost:${server.address().port}/tattoo/`

const browser = await chromium.launch()
const bad = []
let passed = 0
const is = (ok, what, got) => { if (ok) passed++; else bad.push(got === undefined ? what : `${what} (got ${JSON.stringify(got)})`) }

// a few pages at a time, so that the ones being timed are not waiting for the others
let free = 5
const queue = []
const turn = () => free > 0 ? void free-- : new Promise((ok) => queue.push(ok))
const done = () => queue.length ? queue.shift()() : free++

const visit = async (name, { size = [1280, 800], query = '', ...opts }, test) => {
  await turn()
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, permissions: ['clipboard-read', 'clipboard-write'], ...opts })
  const p = await c.newPage()
  p.on('pageerror', (e) => bad.push(`${name}: ${e.message}`))
  p.on('response', (r) => r.status() >= 400 && bad.push(`${name}: ${r.status()} ${r.url()}`))
  p.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(home) && bad.push(`${name}: calls ${r.url()}`))
  try { await p.goto(home + query); await test(p, (ok, what, got) => is(ok, `${name}: ${what}`, got)) } catch (e) { bad.push(`${name}: ${e.message.split('\n')[0]}`) }
  await c.close()
  done()
}
const jump = (p, y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y)
const walk = async (p, step = .6) => {
  for (let y = 0; y < await p.evaluate(() => document.documentElement.scrollHeight); y += Math.round(p.viewportSize().height * step)) { await jump(p, y); await p.waitForTimeout(70) }
}
const text = (p, s) => p.$eval(s, (e) => e.textContent.trim())

const jobs = []

for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) jobs.push(visit(`${w}px`, { size: [w, w < 600 ? 780 : 900] }, async (p, is) => {
  await walk(p)
  await p.waitForTimeout(500)
  const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('.strip, .cam, .her, svg, .sr') && e.getBoundingClientRect().right > innerWidth + 8).map((e) => e.className || e.tagName).slice(0, 4))
  is(!wide.length, 'nothing runs off the side', wide)
  is(await p.evaluate(() => { scrollTo(200, scrollY); return scrollX }) === 0, 'the page cannot slide sideways')
  const blank = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth && !i.matches('[data-look-img]')).map((i) => i.alt || i.src))
  is(!blank.length, 'every picture loads', blank)
  // words that sit on top of other words: each strip, name and headline against its neighbours
  const clash = await p.evaluate(() => {
    const boxes = [...document.querySelectorAll('.names li, .stops .when, .stops a, .soon li, .how li, .slots label, .rail span, .foot p, .later, .wait, .go > *')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width)
    const hit = ([, a], [, b]) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => !a[0].contains(b[0]) && hit(a, b)).map((b) => `${a[0].textContent.trim().slice(0, 20)} / ${b[0].textContent.trim().slice(0, 20)}`)).slice(0, 4)
  })
  is(!clash.length, 'no words sit on other words', clash)
}))

// the poster prints itself, ends whole, and says who, what and how to book without a scroll
for (const size of [[1280, 720], [1366, 650], [1440, 900], [1920, 1080], [1024, 768], [820, 1180], [390, 844], [360, 640]]) jobs.push(visit(`poster at ${size.join('x')}`, { size }, async (p, is) => {
  await p.waitForTimeout(2600)
  const got = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect(), on = (s) => { const b = r(s); return b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= -12 && b.right <= innerWidth + 12 }
    return { running: document.querySelector('.poster').getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished').length, prints: [...document.querySelectorAll('.her img')].every((i) => i.naturalWidth && getComputedStyle(i).clipPath !== 'inset(0px 0px 100%)'), title: on('.poster .big'), soft: on('.soft'), book: on('.top .slip'), bill: on('.bill'), face: r('.her').top < innerHeight * .6, apart: ['h1', '.soft', '.bill'].every((a, i, all) => all.slice(i + 1).every((b) => { const x = r(a), y = r(b); return x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top })), clear: r('.bill').right <= r('.her').left + r('.her').width * .2 }
  })
  is(!got.running && got.prints, 'both inks are down', got)
  is(got.title && got.soft && got.book && got.face, 'headline, line, face and Book are all in view', got)
  if (size[0] / size[1] > 1.1) { is(got.bill, 'and so is what Terrie does', got); is(got.apart && got.clear, 'and the words have room', got) }
}))

// each tattoo is written while the screen is held still, finished before the photograph starts, and credited at the end
for (const size of [[1280, 800], [390, 844], [768, 1024], [820, 1180]]) jobs.push(visit(`tattoos at ${size[0]}px`, { size }, async (p, is) => {
  await p.waitForSelector('.scene .ink')
  const look = (id) => p.evaluate((id) => {
    const f = document.querySelector(`.scene[data-ink=${id}]`), cv = f.querySelector('canvas'), h = f.querySelector('.hold').getBoundingClientRect()
    // how much of the real ink is on the sheet, counted from the picture itself
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const ink = (what) => { c.canvas.width = c.canvas.height = 160; c.drawImage(what, 0, 0, 160, 160); return c.getImageData(0, 0, 160, 160).data.filter((_, i) => i % 4 === 3) }
    const count = (what) => ink(what).reduce((n, v) => n + v, 0)
    const real = (window.real ??= {})[id] ??= Object.assign(new Image(), { src: `img/ink-${id}.webp` })
    // where every speck of it is on the screen
    const cam = f.querySelector('.cam'), view = new DOMMatrix(getComputedStyle(cam).transform), spots = []
    if (real.naturalWidth) ink(real).forEach((v, i) => { if (v > 100) { const q = view.transformPoint({ x: cv.offsetLeft + (i % 160 + .5) / 160 * cv.offsetWidth, y: cv.offsetTop + (Math.floor(i / 160) + .5) / 160 * cv.offsetHeight }); spots.push([q.x + h.left, q.y + h.top]) } })
    const img = f.querySelector('img'), slip = f.querySelector('.two')
    return { done: real.complete && real.naturalWidth ? +(count(cv) / count(real)).toFixed(3) : -1, photo: +img.style.opacity, soaked: img.style.maskImage === 'none', sheet: +f.querySelector('.ink').style.opacity, credit: +slip.style.opacity, covered: [...f.querySelectorAll('.slip')].reduce((n, e) => { const b = e.getBoundingClientRect(); return n + spots.filter(([x, y]) => x > b.left && x < b.right && y > b.top && y < b.bottom).length }, 0), seen: spots.length > 20 && spots.every(([x, y]) => x > 0 && x < innerWidth && y > 0 && y < innerHeight), scale: +Math.hypot(view.a, view.b).toFixed(2), turned: +(Math.atan2(view.b, view.a) * 57.3).toFixed(1), still: Math.abs(h.top) < 2 }
  }, id)
  // goes to a point in the scroll, waits for the page to get there, and makes sure it stays
  const go = async (id, at, right) => {
    await jump(p, await p.evaluate(([id, at]) => { const r = document.querySelector(`.scene[data-ink=${id}]`).getBoundingClientRect(); return r.top + scrollY + (r.height - innerHeight) * at }, [id, at]))
    let now = await look(id)
    for (let i = 0; i < 40 && !right(now); i++) { await p.waitForTimeout(100); now = await look(id) }
    await p.waitForTimeout(150)
    return look(id)
  }
  const whole = (v) => v.done > .97 && v.done < 1.03
  const blank = (v) => v.done >= 0 && v.done < .15 && v.photo === 0 && v.still
  const drawn = (v) => whole(v) && v.photo === 0 && v.seen && v.still
  const photo = (v) => !v.covered && v.photo === 1 && v.soaked && v.sheet === 0 && v.credit === 1 && v.seen && v.still
  for (const id of await p.$$eval('.scene', (a) => a.map((e) => e.dataset.ink))) {
    const start = await go(id, 0, blank), early = await go(id, .2, (v) => v.scale > 1 && v.done > .2), mid = await go(id, .46, drawn), end = await go(id, .99, photo)
    is(blank(start), `${id} starts as plain colour`, start)
    is(drawn(mid), `${id} is finished, large and all in view before the photograph starts`, mid)
    is(photo(end), `${id} ends as the photograph, tattoo in view and not under a label, credited to Terrie`, end)
    is(early.scale > 1.05 && early.photo === 0 && end.scale === 1 && end.turned === 0, `${id} is written close up, and comes to rest square`, [early, end])
  }
}))

// the hands draw themselves as they come up the screen, and are simply there when nothing can move
const hands = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-drawn]'), cv = el.querySelector('canvas')
  if (!cv) return el.querySelector('img')?.naturalWidth ? 'picture' : 'missing'
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
  let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]
  return n
})
jobs.push(visit('hands', {}, async (p, is) => {
  const at = async (v) => { await jump(p, await p.evaluate((v) => { const r = document.querySelector('.hands').getBoundingClientRect(); return r.top + scrollY - innerHeight * v }, v)); await p.waitForTimeout(900) }
  is(await hands(p) === 0, 'start blank')
  await at(.65); const part = await hands(p)
  await at(.1); const full = await hands(p)
  is(part > 0 && part < full, 'are drawn as they come up the screen', [part, full])
  await at(.95); is(await hands(p) >= full, 'and stay drawn on the way back')
}))

for (const [name, opts] of [['reduced motion', { reducedMotion: 'reduce' }], ['no script', { javaScriptEnabled: false }]]) for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`${name} at ${size[0]}px`, { size, ...opts }, async (p, is) => {
  await walk(p, .8); await p.waitForTimeout(400)
  is(await hands(p) === 'picture', 'the hands are there as a picture', await hands(p))
  const got = await p.evaluate(() => [...document.querySelectorAll('.scene')].map((s) => ({ tall: Math.round(s.offsetHeight / innerHeight * 100), photo: getComputedStyle(s.querySelector('img')).opacity, credit: getComputedStyle(s.querySelector('.two')).opacity })))
  is(got.length === 4 && got.every((s) => s.photo === '1' && s.credit === '1' && (name === 'no script' || s.tall === 100)), 'every tattoo is simply there', got)
  for (const s of ['h1 .big', '.her img', '.stops li', '[data-letter]', '.rail li', '.end .big']) is(await p.isVisible(s), `${s} is there`)
}))

const places = (p) => p.$$eval('[data-stops] > li, .soon a', (a) => a.map((e) => e.dataset.place || e.dataset.go))
for (const [now, count, first, line] of [['2027-01-01', 8, 'London', 'Booking open: Freetown'], ['2027-01-10', 8, 'London', 'Now in London until 15 January'], ['2027-01-20', 7, 'Freetown', 'Booking open: Freetown'], ['2027-02-13', 6, 'Abidjan', null]]) jobs.push(visit(`dates on ${now}`, { query: `?now=${now}` }, async (p, is) => {
  const list = await places(p)
  is(list.length === count && list[0] === first, `${count} places, ${first} first`, list)
  is((await p.$$('[name=place] option')).length === count, 'the form offers the same places')
  is(line ? (await text(p, '[data-next]')).startsWith(line) : await p.isHidden('[data-next]'), 'the poster agrees', await text(p, '[data-next]'))
}))

jobs.push(visit('a closer look', {}, async (p, is) => {
  await p.click('.notes li:nth-child(2) a')
  is(await p.isVisible('[data-look]') && await text(p, '[data-look-credit]') === 'Written by her grandma', 'opens with its credit', await text(p, '[data-look-credit]'))
  await p.keyboard.press('ArrowRight')
  is(await text(p, '[data-look-credit]') === 'Written by her mum', 'the arrow keys move on')
  await p.click('[data-step="-1"]'); await p.click('[data-step="-1"]'); await p.click('[data-step="-1"]')
  is(await text(p, '[data-look-credit]') === 'In memory of her cat', 'Back goes round to the last one', await text(p, '[data-look-credit]'))
  await p.waitForFunction(() => document.querySelector('[data-look-img]').naturalWidth > 0)
  is(!!await p.getAttribute('[data-look-img]', 'alt'), 'each is described')
  await p.keyboard.press('Escape')
  is(await p.isHidden('[data-look]'), 'Escape closes it')
  is(await p.evaluate(() => document.activeElement.dataset.open === 'fondest'), 'and you are back where you were')
}))

jobs.push(visit('top bar', {}, async (p, is) => {
  const y = () => p.evaluate(() => document.querySelector('.top').getBoundingClientRect().bottom)
  await jump(p, 3000); await p.waitForTimeout(500)
  is(await y() <= 0, 'is out of the way going down', await y())
  await jump(p, 2800); await p.waitForTimeout(500)
  is(await y() > 30, 'and comes back going up', await y())
  await p.click('.top a[href="#dates"]'); await p.waitForTimeout(1600)
  is(Math.abs(await p.$eval('#dates', (e) => e.getBoundingClientRect().top)) < 4, 'its links land on their sections', await p.$eval('#dates', (e) => e.getBoundingClientRect().top))
}))

jobs.push(visit('booking', { query: '?now=2027-01-01' }, async (p, is) => {
  await p.click('[data-stops] [data-place=Freetown] a')
  is(await p.inputValue('[name=place]') === 'Freetown', 'a place fills in the city')
  is(await p.isHidden('[data-sent]') && await p.isHidden('[data-oops]'), 'nothing is said before it is sent')
  await p.click('[data-letter] [type=submit]')
  is((await text(p, '[data-oops]')).startsWith('I still need who it’s for'), 'says what is missing')
  is(await p.isHidden('[data-sent]'), 'and does not say it is ready')
  is(await p.evaluate(() => document.activeElement.name) === 'for', 'goes to the first gap')
  await p.fill('[name=for]', 'my nan')
  await p.fill('[name=name]', 'Ana Ruiz & Co')
  await p.fill('[name=born]', '2009-06-01')
  await p.fill('[name=email]', 'ana@example')
  await p.fill('[name=story]', 'My nan’s “love you”\nfrom a card')
  await p.fill('[name=where]', 'wrist')
  await p.fill('[name=size]', '6')
  await p.click('[data-letter] [type=submit]')
  is((await text(p, '[data-oops]')).startsWith('You need to be 18'), 'turns away under-18s')
  await p.fill('[name=born]', '1990-06-01')
  await p.click('[data-letter] [type=submit]')
  is(await p.isVisible('[data-sent]') && await p.isHidden('[data-oops]'), 'accepts a finished request')
  await p.click('[data-copy]')
  const sent = await p.evaluate(() => navigator.clipboard.readText())
  is(['My tattoo is for my nan.', 'My nan’s “love you”\nfrom a card', 'Where: wrist', 'Width: about 6 cm', 'City: Freetown', 'Name: Ana Ruiz & Co', 'Date of birth: 1 June 1990', 'Email: ana@example'].every((s) => sent.includes(s)), 'the email says everything', sent)
  await p.fill('[name=for]', 'my great great grandmother Rosalind'); await p.waitForTimeout(100)
  is(await p.$eval('[name=for]', (e) => e.scrollWidth <= e.clientWidth + 2), 'a long name still fits', await p.$eval('[name=for]', (e) => [e.scrollWidth, e.clientWidth]))
}))

await Promise.all(jobs)
await browser.close()
server.close()
console.log(`${passed} checks passed${bad.length ? `, ${bad.length} failed:\n  ${bad.join('\n  ')}` : ''}`)
process.exit(bad.length ? 1 : 0)
