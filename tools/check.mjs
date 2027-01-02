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

const visit = async (name, { size = [1280, 800], query = '', block, ...opts }, test) => {
  await turn()
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, permissions: ['clipboard-read', 'clipboard-write'], ...opts })
  const p = await c.newPage()
  if (block) await p.route(block, (r) => r.abort())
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
// go past everything that draws itself, and wait for it to finish by itself
const drawAll = async (p) => {
  await walk(p, .3)
  await p.waitForFunction(() => [...document.querySelectorAll('[data-ink], [data-drawn]')].every((e) => !e.offsetParent || e.classList.contains('done')) && !document.getAnimations().filter((a) => a.playState === 'running').length, null, { timeout: 15000 })
  await p.evaluate(() => Promise.all([...document.images].filter((i) => i.complete && i.naturalWidth).map((i) => i.decode().catch(() => {}))))
}
const text = (p, s) => p.$eval(s, (e) => e.textContent.trim())

const jobs = []
const now = '?now=2027-01-02'

for (const w of [320, 360, 390, 600, 768, 1024, 1440, 1920]) jobs.push(visit(`${w}px`, { size: [w, w < 600 ? 780 : 900], query: now }, async (p, is) => {
  await p.click('[data-more]')
  await walk(p)
  await p.waitForTimeout(400)
  const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('.her, .cam, .rail, .soft, svg, .sr, .skip') && e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName).slice(0, 4))
  is(!wide.length, 'nothing runs off the side', wide)
  is(await p.evaluate(() => { scrollTo(200, scrollY); return scrollX }) === 0, 'the page cannot slide sideways')
  const blank = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth && !i.matches('[data-look-img]')).map((i) => i.alt || i.src))
  is(!blank.length, 'every picture loads', blank)
  const clash = await p.evaluate(() => {
    const boxes = [...document.querySelectorAll('.top a, .top summary, .poster .big, .soft, .bill p, h2 .big, .kind header p, .sketches header p, .wall .slip, .scene .slip:not(.two), h3, .how p, .stops p, .stops a, .soon b, .soon span, .wait, .dedicate, .lead, .slots label, .go > *, .bio p, .strip .slip, .rail span, .bags p, .may .big, .foot p, .all button')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width)
    const hit = ([, a], [, b]) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
    const bar = (b) => !!b[0].closest('.top')
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => bar(a) === bar(b) && !a[0].contains(b[0]) && !b[0].contains(a[0]) && hit(a, b)).map((b) => `${a[0].textContent.trim().slice(0, 20)} / ${b[0].textContent.trim().slice(0, 20)}`)).slice(0, 4)
  })
  is(!clash.length, 'no words sit on other words', clash)
}))

// the first screen says what Terrie does and how to book
for (const size of [[1280, 720], [1366, 650], [1440, 900], [1920, 1080], [1024, 768], [820, 1180], [390, 844], [360, 640]]) jobs.push(visit(`first screen at ${size.join('x')}`, { size, query: now }, async (p, is) => {
  await p.waitForTimeout(2600)
  is(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length) === 0, 'the opening has finished in two and a half seconds')
  const off = await p.evaluate(() => ['h1', '.soft', ...(innerWidth > innerHeight ? ['.bill .slip'] : []), '.top .slip'].filter((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || (s !== '.soft' && (b.left < 0 || b.right > innerWidth)) }))
  is(!off.length, 'who, what and how to book are all in view', off)
  const her = await p.evaluate(() => { const b = document.querySelector('.her').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), up: document.querySelector('.her img').naturalWidth > 0 } })
  if (size[1] > 640) is(her.up && her.top < size[1] && (size[0] < size[1] || her.bottom <= size[1]), 'and so is Terrie', her)
}))

// short enough to get round
for (const [size, most] of [[[1440, 900], 8.2], [[390, 844], 11]]) jobs.push(visit(`length at ${size[0]}px`, { size }, async (p, is) => {
  const long = await p.evaluate(() => document.documentElement.scrollHeight / innerHeight)
  await p.waitForTimeout(100)
  is(long <= most, `no more than ${most} screens`, +long.toFixed(1))
}))

// wherever you stop, the page is finished: the same picture arriving from above and from below, and nothing still moving
for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`stopping anywhere at ${size[0]}px`, { size, query: now }, async (p, is) => {
  await drawAll(p)
  const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  const odd = []
  for (const part of [.07, .19, .33, .41, .58, .66, .83, .94]) {
    const y = Math.round(end * part)
    await jump(p, Math.max(0, y - 500)); await jump(p, y); await p.waitForTimeout(150)          // the shortest anyone could stop for
    const down = await p.screenshot()
    await jump(p, Math.min(end, y + 500)); await jump(p, y); await p.waitForTimeout(150)
    const up = await p.screenshot()
    if (!down.equals(up)) odd.push(part)
  }
  is(!odd.length, 'the page looks the same however you got there', odd)
  is(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length) === 0, 'and nothing is moving')
}))

// the bar is always there, and every link lands
for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`getting about at ${size[0]}px`, { size }, async (p, is) => {
  const phone = size[0] < 860
  const lands = async (id) => { await p.waitForTimeout(80); return p.$eval(id, (e) => Math.round(e.getBoundingClientRect().top)) }
  for (const id of ['#sketches', '#tattoos', '#dates', '#how', '#about']) {
    if (phone) await p.click('.menu summary')
    await p.click(`${phone ? '.menu' : '.row'} a[href="${id}"]`)
    const y = await lands(id)
    is(Math.abs(y - 64) < 3, `${id} lands under the bar`, y)
    if (phone) is(await p.$eval('.menu', (e) => !e.open), 'and the menu closes')
  }
  await p.click('.top .slip')
  is(Math.abs(await lands('#book') - 64) < 3, 'Book is one tap away from anywhere', await lands('#book'))
  if (phone) { await p.click('.menu summary'); await p.keyboard.press('Escape'); is(await p.$eval('.menu', (e) => !e.open), 'Escape closes the menu') }
}))

// the one drawing: starts when you reach it, finishes without another touch, and stays finished
for (const size of [[1440, 900], [820, 1180], [390, 844]]) jobs.push(visit(`the drawing at ${size[0]}px`, { size }, async (p, is) => {
  const now = () => p.evaluate(() => ({ photo: +getComputedStyle(document.querySelector('.cam img')).opacity, label: +document.querySelector('.two').style.opacity, mask: document.querySelector('.cam img').style.maskImage, cam: document.querySelector('.cam').style.transform, hands: document.querySelector('.hands canvas')?.width > 300 }))
  is((await now()).photo === 0, 'waits for you')
  const top = await p.$eval('.scene', (e) => e.getBoundingClientRect().top + scrollY)
  await jump(p, top - size[1] * .55)
  await p.waitForFunction(() => document.querySelector('.two').style.opacity === '1', null, { timeout: 9000 })
  await p.waitForTimeout(600)
  const end = await now()
  is(end.photo === 1 && end.mask === 'none', 'finishes by itself on the photograph', end)
  await jump(p, 0); await p.waitForTimeout(150); await jump(p, top - 64); await p.waitForTimeout(150)
  is(JSON.stringify(await now()) === JSON.stringify(end), 'and does not start again')
}))

// if the drawing never arrives, the photographs are simply there
jobs.push(visit('no drawing', { block: '**/ink.json*' }, async (p, is) => {
  await p.waitForFunction(() => !document.documentElement.classList.contains('moves'))
  is(await p.$$eval('[data-ink] .cam img', (a) => a.every((e) => getComputedStyle(e).opacity === '1')), 'shows the photographs')
}))

// every tattoo in the grids: ends exactly where the plain photograph would be, and nobody's words are cut off or covered
const sit = (p) => p.$$eval('.wall a', (a) => a.filter((e) => e.offsetParent).map((e) => { const b = e.getBoundingClientRect(), r = e.querySelector('img').getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.width, r.height].map(Math.round) }))
for (const size of [[1440, 900], [820, 1180], [390, 844]]) {
  let plain
  const first = visit(`plain photographs at ${size[0]}px`, { size, reducedMotion: 'reduce' }, async (p) => { await p.click('[data-more]'); await walk(p); plain = await sit(p) })
  jobs.push(first, visit(`the grids at ${size[0]}px`, { size }, async (p, is) => {
    await p.click('[data-more]')
    await drawAll(p)
    const end = await sit(p)
    await first
    is(end.length === 18 && end.every((r, i) => r.every((v, k) => Math.abs(v - plain[i][k]) <= 1)), 'each tattoo lands exactly on its photograph', end.map((r, i) => [r, plain[i]]).filter(([a, b]) => a.some((v, k) => Math.abs(v - b[k]) > 1)))
    const state = await p.$$eval('[data-ink]', (a) => a.filter((e) => { const i = e.querySelector('.cam img'), s = getComputedStyle(i); return s.opacity !== '1' || i.style.maskImage !== 'none' || e.querySelector('.ink').style.opacity !== '0' }).map((e) => e.dataset.ink))
    is(!state.length, 'and ends as the photograph, whole', state)
    const lost = await p.$$eval('[data-ink]', (a) => a.map((e) => {
      const c = e.querySelector('canvas'), cam = c.getBoundingClientRect(), box = e.querySelector('.hold').getBoundingClientRect(), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, tags = [...e.querySelectorAll('.slip')].map((t) => t.getBoundingClientRect())
      let ink = 0, gone = 0
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (g[(y * c.width + x) * 4 + 3] > 70) { ink++; const X = cam.left + x / c.width * cam.width, Y = cam.top + y / c.height * cam.height; if (X < box.left || X > box.right || Y < box.top || Y > box.bottom || tags.some((t) => X > t.left && X < t.right && Y > t.top && Y < t.bottom)) gone++ }
      return [e.dataset.ink, ink > 30 ? +(gone / ink * 100).toFixed(1) : 100]
    }))
    const words = ['loveyou', 'champagne', 'pook', 'thankyou', 'fondest', 'seeyou', 'moon', 'fun']
    is(!lost.some(([id, n]) => words.includes(id) && n > 0), 'all the handwriting can be read', lost.filter(([id, n]) => words.includes(id) && n > 0))
    is(!lost.some(([, n]) => n > 25), 'and the pictures are not covered', lost.filter(([, n]) => n > 25))
  }))
}

// headlines are drawn as you reach them
jobs.push(visit('headlines', {}, async (p, is) => {
  is(await p.$eval('#how .big', (e) => getComputedStyle(e.querySelector('mask path')).strokeDashoffset !== '0px'), 'wait for you')
  await drawAll(p)
  is(await p.$$eval('.big', (a) => a.every((e) => !e.querySelector('g').hasAttribute('mask'))), 'and are all finished')
}))

jobs.push(visit('more tattoos', {}, async (p, is) => {
  const shown = () => p.$$eval('.wall li', (a) => a.filter((e) => e.offsetParent).length)
  is(await shown() === 10, 'starts with ten', await shown())
  await p.click('[data-more]')
  is(await shown() === 18 && await p.isHidden('[data-more]').catch(() => true), 'then shows the rest', await shown())
  is(await p.evaluate(() => document.activeElement.closest('#more') !== null), 'and takes you to them')
}))

for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`no script at ${size[0]}px`, { size, javaScriptEnabled: false }, async (p, is) => {
  await walk(p, .8)
  is((await p.$$eval('.wall li, .rail li, .scene', (a) => a.filter((e) => e.offsetParent).length)) === 37, 'every tattoo and sketch is there')
  is(!await p.isVisible('.all'), 'and no button that does nothing')
  is(await p.$eval('.cam img', (e) => e.naturalWidth > 0 && getComputedStyle(e).opacity === '1'), 'the photograph is simply there')
  for (const s of ['h1', '.stops li', '[data-letter]', size[0] < 860 ? '.menu summary' : '.row a', 'footer a']) is(await p.isVisible(s), `${s} is there`)
}))

jobs.push(visit('reduced motion', { reducedMotion: 'reduce' }, async (p, is) => {
  await walk(p)
  is(await p.$eval('.cam img', (e) => e.naturalWidth > 0 && getComputedStyle(e).opacity === '1') && !await p.$('canvas'), 'the photographs are simply there, with nothing drawn')
  is(await p.$$eval('.big mask path', (a) => a.every((e) => getComputedStyle(e).strokeDasharray === 'none')), 'and the headlines are whole')
  is(await p.evaluate(() => [...document.querySelectorAll('.scene .slip')].every((e) => getComputedStyle(e).opacity === '1')), 'with both labels')
}))

const places = (p) => p.$$eval('[data-stops] > li, .soon a', (a) => a.map((e) => e.dataset.place || e.dataset.go))
for (const [day, count, first, line] of [['2027-01-01', 8, 'London', 'Booking open: Freetown'], ['2027-01-10', 8, 'London', 'Now in London until 15 January'], ['2027-01-20', 7, 'Freetown', 'Booking open: Freetown'], ['2027-02-13', 6, 'Abidjan', null]]) jobs.push(visit(`dates on ${day}`, { query: `?now=${day}` }, async (p, is) => {
  const list = await places(p)
  is(list.length === count && list[0] === first, `${count} places, ${first} first`, list)
  is((await p.$$('[name=place] option:not([value=""])')).length === count, 'the form offers the same places')
  is(line ? (await text(p, '[data-next]')).startsWith(line) : await p.isHidden('[data-next]'), 'the first screen agrees', await text(p, '[data-next]'))
}))

jobs.push(visit('a closer look', {}, async (p, is) => {
  const credit = () => text(p, '[data-look-credit]')
  await p.click('.wall li:nth-child(2) a')
  is(await p.isVisible('[data-look]') && await credit() === 'Written by her dad', 'opens with its credit', await credit())
  await p.keyboard.press('ArrowRight')
  is(await credit() === 'Written by her mum', 'the arrow keys move on', await credit())
  for (let i = 0; i < 3; i++) await p.click('[data-step="-1"]')
  is(await credit() === 'Amour, in red ink', 'Back goes round to the last one', await credit())
  await p.waitForFunction(() => document.querySelector('[data-look-img]').naturalWidth > 0)
  is(!!await p.getAttribute('[data-look-img]', 'alt'), 'each is described')
  await p.keyboard.press('Escape')
  is(await p.isHidden('[data-look]'), 'Escape closes it')
  is(await p.evaluate(() => document.activeElement.dataset.credit) === 'Written by her dad', 'and you are back where you were')
}))

jobs.push(visit('booking', { query: '?now=2027-01-01' }, async (p, is) => {
  is(await p.inputValue('[name=place]') === '', 'no city is chosen for you')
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
}))

await Promise.all(jobs)
await browser.close()
server.close()
console.log(`${passed} checks passed${bad.length ? `, ${bad.length} failed:\n  ${bad.join('\n  ')}` : ''}`)
process.exit(bad.length ? 1 : 0)
