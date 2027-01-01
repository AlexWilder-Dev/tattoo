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

const visit = async (name, { size = [1280, 800], query = '', seen = true, ...opts }, test) => {
  await turn()
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, permissions: ['clipboard-read', 'clipboard-write'], ...opts })
  const p = await c.newPage()
  p.on('pageerror', (e) => bad.push(`${name}: ${e.message}`))
  p.on('response', (r) => r.status() >= 400 && bad.push(`${name}: ${r.status()} ${r.url()}`))
  // where the written line comes to rest on the first screen, and where the real tattoo is under it
  if (!seen) await p.addInitScript(() => addEventListener('transitionend', (e) => {
    if (e.propertyName !== 'transform' || e.target.tagName !== 'CANVAS') return
    const a = e.target.getBoundingClientRect(), f = document.querySelector('.hero img').getBoundingClientRect()
    const [h, , , , [x, y, w]] = window.LINE, side = Math.max(f.width, f.height / h * 1000), k = side / 1000
    window.off = [a.left - (f.left + (f.width - side) * .5 + x * k), a.top - (f.top + (f.height - h * k) * .3 + y * k), a.width - w * k].map(Math.abs)
  }, true))
  if (seen && opts.javaScriptEnabled !== false) await p.addInitScript(() => sessionStorage.setItem('seen', '1'))
  try { await p.goto(home + query); await test(p, (ok, what, got) => is(ok, `${name}: ${what}`, got)) } catch (e) { bad.push(`${name}: ${e.message.split('\n')[0]}`) }
  await c.close()
  done()
}
const jump = (p, y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y)
const walk = async (p, step = .6) => {
  for (let y = 0; y < await p.evaluate(() => document.documentElement.scrollHeight); y += Math.round(p.viewportSize().height * step)) { await jump(p, y); await p.waitForTimeout(70) }
}

const jobs = []

for (const w of [320, 360, 390, 768, 1024, 1440, 1920]) jobs.push(visit(`${w}px`, { size: [w, w < 600 ? 780 : 900] }, async (p, is) => {
  await walk(p)
  await p.waitForTimeout(500)
  const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('.strip, svg') && !e.matches('.hero .arm, .hero .sheet') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName).slice(0, 4))
  is(!wide.length, 'nothing runs off the side but the first sheet, which is meant to', wide)
  is(await p.evaluate(() => { scrollTo(200, scrollY); return scrollX }) === 0, 'the page cannot slide sideways')
  const blank = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.alt))
  is(!blank.length, 'every picture loads', blank)
}))

jobs.push(visit('opening', { seen: false }, async (p, is) => {
  is(await p.evaluate(() => document.documentElement.classList.contains('intro')), 'starts on blank paper')
  await p.waitForFunction(() => document.documentElement.classList.contains('land'), null, { timeout: 15000, polling: 'raf' })
  const fade = await p.evaluate(() => ['.say', '.hero picture'].map((s) => +getComputedStyle(document.querySelector(s)).opacity))
  is(fade.every((v) => v < .9), 'the photograph and words fade in round the line', fade)
  await p.waitForFunction(() => !document.documentElement.classList.contains('intro'), null, { timeout: 15000 })
  is(await p.evaluate(() => !document.documentElement.classList.contains('intro') && getComputedStyle(document.querySelector('.say')).opacity === '1' && getComputedStyle(document.querySelector('.hero img')).opacity === '1'), 'ends on the photograph and words')
  const off = await p.evaluate(() => window.off)
  is(off?.every((n) => n < 1.5), 'the line lands exactly on the tattoo', off)
  is(await p.evaluate(() => !document.querySelector('.hero canvas')), 'and leaves the real one showing')
}))
jobs.push(visit('opening, interrupted', { seen: false }, async (p, is) => {
  await p.waitForTimeout(700)
  await p.mouse.wheel(0, 200)
  const from = Date.now()
  await p.waitForFunction(() => !document.documentElement.classList.contains('intro'), null, { timeout: 15000 })
  is(Date.now() - from < 4000, 'without a wait', Date.now() - from)
  is(await p.evaluate(() => getComputedStyle(document.querySelector('.say')).opacity === '1'), 'scrolling skips to the end')
}))

// each tattoo is drawn while it is held still, finished before the photograph starts, and a photograph before it lets go
for (const size of [[1280, 800], [390, 844], [768, 1024]]) for (const half of [0, 1]) jobs.push(visit(`tattoos at ${size[0]}px`, { size }, async (p, is) => {
  await p.waitForSelector('.stage .ink')
  const look = (id) => p.evaluate((id) => {
    const f = document.querySelector(id === 'hug' ? '.stage .frame' : `.plate[data-ink=${id}] .frame`)
    const r = f.getBoundingClientRect()
    // how much of the real ink is on the sheet, counted from the picture itself
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const count = (what) => { c.canvas.width = c.canvas.height = 160; c.drawImage(what, 0, 0, 160, 160); return c.getImageData(0, 0, 160, 160).data.reduce((n, v, i) => i % 4 === 3 ? n + v : n, 0) }
    const real = (window.real ??= {})[id] ??= Object.assign(new Image(), { src: `img/ink-${id}.webp` })
    return { done: real.complete && real.naturalWidth ? +(count(f.querySelector('.ink canvas')) / count(real)).toFixed(3) : -1, photo: +f.querySelector('img').style.opacity, top: Math.round(r.top), seen: r.top >= 0 && r.bottom <= innerHeight + 2 }
  }, id)
  // goes to a point in the scroll, waits for the page to get there, and makes sure it stays
  const go = async (id, at, right) => {
    await jump(p, await p.evaluate(([id, at]) => {
      const fig = document.querySelector(id === 'hug' ? '.stage' : `.plate[data-ink=${id}]`)
      const wide = innerWidth >= 800, track = id === 'hug' ? fig : wide ? fig.closest('.row') : fig
      const held = track.querySelector(id === 'hug' ? '.hold' : wide ? '.set' : '.card')
      const r = track.getBoundingClientRect()
      return r.top + scrollY - parseFloat(getComputedStyle(held).top) + (r.height - held.offsetHeight) * at
    }, [id, at]))
    let now = await look(id)
    for (let i = 0; i < 40 && !right(now); i++) { await p.waitForTimeout(100); now = await look(id) }
    await p.waitForTimeout(150)
    return look(id)
  }
  const blank = (v) => v.done >= 0 && v.done < .15 && v.photo === 0 && v.seen
  const whole = (v) => v.done > .97 && v.done < 1.03
  const photo = (v) => whole(v) && v.photo === 1 && v.seen
  const drawn = (v) => whole(v) && v.photo === 0
  for (const id of ['hug', ...await p.$$eval('.plate[data-ink]', (a) => a.map((e) => e.dataset.ink))].filter((_, i) => i % 2 === half)) {
    const start = await go(id, 0, blank), end = await go(id, .99, photo)
    is(blank(start), `${id} starts as blank paper, all in view`, start)
    is(photo(end), `${id} is a photograph before it moves on`, end)
  }
  if (half) return
  const pause = await go('hug', .53, drawn)
  is(drawn(pause), 'the drawing is finished before the photograph starts', pause)
}))

const whole = async (p, is) => {
  await walk(p, .8)
  const hidden = await p.evaluate(() => [...document.images].filter((i) => +getComputedStyle(i).opacity < 1).length)
  is(!hidden, 'every photograph is visible', hidden)
  is(await p.isVisible('h1') && await p.isVisible('[data-letter]') && await p.isVisible('#dates li'), 'words, dates and letter are all there')
}
// the drawings in the margins draw themselves as they come up the screen, and are simply there when nothing can move
const margins = (p) => p.evaluate(() => [...document.querySelectorAll('[data-drawn]')].map((el) => {
  const cv = el.querySelector('canvas')
  if (!cv) return el.querySelector('img')?.complete ? 'picture' : 'missing'
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
  let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]
  return n
}))
jobs.push(visit('margin drawings', {}, async (p, is) => {
  const at = async (sel, v) => { await jump(p, await p.evaluate(([sel, v]) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.top + scrollY - innerHeight * v }, [sel, v])); await p.waitForTimeout(900) }
  const start = await margins(p)
  is(start.length === 2 && start.every((n) => n === 0), 'start blank', start)
  await at('.approach .drawn', .65); const part = (await margins(p))[0]
  await at('.approach .drawn', .1); const full = (await margins(p))[0]
  is(part > 0 && part < full, 'the hands are drawn as they come up the screen', [part, full])
  await at('.approach .drawn', .95); is((await margins(p))[0] >= full, 'and stay drawn on the way back')
  await at('.letter .drawn', .1); is((await margins(p))[1] > 0, 'the lily is drawn beside the letter')
}))
for (const [name, opts] of [['reduced motion', { reducedMotion: 'reduce' }], ['no script', { javaScriptEnabled: false }]]) jobs.push(visit(`margin drawings, ${name}`, opts, async (p, is) => {
  await walk(p); await p.waitForTimeout(400)
  const seen = await margins(p)
  is(seen.length === 2 && seen.every((n) => n === 'picture'), 'are there as pictures', seen)
}))

jobs.push(visit('reduced motion', { reducedMotion: 'reduce', seen: false }, whole))
jobs.push(visit('no script', { javaScriptEnabled: false }, async (p, is) => {
  is(await p.isVisible('h1') && await p.isVisible('.hero img') && await p.isVisible('[data-letter]'), 'the page is complete')
  is(await p.$$eval('.frame img', (a) => a.every((i) => getComputedStyle(i).opacity === '1')), 'every photograph is simply there')
}))

const text = (p, s) => p.$eval(s, (e) => e.textContent)
const places = (p) => p.$$eval('#dates li', (a) => a.map((e) => e.dataset.place))
for (const [now, count, first, line] of [['2027-01-01', 8, 'London', 'Booking open: Freetown'], ['2027-01-10', 8, 'London', 'Now in London until 15 January'], ['2027-01-20', 7, 'Freetown', 'Booking open: Freetown'], ['2027-02-13', 6, 'Abidjan', null]]) jobs.push(visit(`dates on ${now}`, { query: `?now=${now}` }, async (p, is) => {
  const list = await places(p)
  is(list.length === count && list[0] === first, `${count} places, ${first} first`, list)
  is((await p.$$('[name=place] option')).length === count, 'the letter offers the same places')
  is(line ? (await text(p, '[data-next]')).startsWith(line) : await p.isHidden('[data-next]'), 'the first screen agrees', await text(p, '[data-next]'))
}))

jobs.push(visit('letter', { query: '?now=2027-01-01' }, async (p, is) => {
  await p.click('#dates li[data-place=Freetown] a')
  is(await p.inputValue('[name=place]') === 'Freetown', 'a date fills in the place')
  await p.click('[data-letter] [type=submit]')
  is((await text(p, '[data-oops]')).startsWith('I still need your name'), 'says what is missing')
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
  is(await p.isVisible('[data-sent]') && await p.isHidden('[data-oops]'), 'accepts a finished letter')
  await p.click('[data-copy]')
  const sent = await p.evaluate(() => navigator.clipboard.readText())
  is(['My name is Ana Ruiz & Co, I was born on 1 June 1990', 'tattoo me in Freetown', 'My nan’s “love you”\nfrom a card', 'on my wrist, about 6 cm wide', 'See you soon,\nAna Ruiz & Co'].every((s) => sent.includes(s)), 'the letter says everything', sent)
}))

await Promise.all(jobs)
await browser.close()
server.close()
console.log(`${passed} checks passed${bad.length ? `, ${bad.length} failed:\n  ${bad.join('\n  ')}` : ''}`)
process.exit(bad.length ? 1 : 0)
