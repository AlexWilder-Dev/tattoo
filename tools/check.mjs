// Opens the built site in a real browser and tries everything a visitor can do.
//
//     node build.mjs && node tools/check.mjs      needs Playwright; about 20 seconds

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
const now = '?now=2027-01-02'

for (const w of [320, 360, 390, 600, 768, 1024, 1440, 1920]) jobs.push(visit(`${w}px`, { size: [w, w < 600 ? 780 : 900], query: now }, async (p, is) => {
  await p.click('[data-more=wall]'); await p.click('[data-more=rail]')
  await walk(p)
  await p.waitForTimeout(400)
  const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('.her, svg, .sr, .skip') && e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName).slice(0, 4))
  is(!wide.length, 'nothing runs off the side', wide)
  is(await p.evaluate(() => { scrollTo(200, scrollY); return scrollX }) === 0, 'the page cannot slide sideways')
  const blank = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth && !i.matches('[data-look-img]')).map((i) => i.alt || i.src))
  is(!blank.length, 'every picture loads', blank)
  const clash = await p.evaluate(() => {
    const boxes = [...document.querySelectorAll('.top a, .top summary, h1, h2, h3, .lead, .do a, .next, .wall span, .how li p, .stops p, .stops a, .soon a, .soon span, .slots label, .go > *, .rail span, footer p')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width)
    const hit = ([, a], [, b]) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
    const bar = (b) => !!b[0].closest('.top')
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => bar(a) === bar(b) && !a[0].contains(b[0]) && hit(a, b)).map((b) => `${a[0].textContent.trim().slice(0, 20)} / ${b[0].textContent.trim().slice(0, 20)}`)).slice(0, 4)
  })
  is(!clash.length, 'no words sit on other words', clash)
}))

// the first screen says what Terrie does and how to book
for (const size of [[1280, 720], [1366, 650], [1440, 900], [1920, 1080], [1024, 768], [820, 1180], [390, 844], [360, 640]]) jobs.push(visit(`first screen at ${size.join('x')}`, { size, query: now }, async (p, is) => {
  await p.waitForTimeout(300)
  const off = await p.evaluate(() => ['h1', '.lead', '.do .slip', '.top .slip'].filter((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth }))
  is(!off.length, 'who, what and how to book are all in view', off)
  const her = await p.evaluate(() => { const b = document.querySelector('.her').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), up: document.querySelector('.her img').naturalWidth > 0 } })
  if (size[1] > 640) is(her.up && her.top < size[1] && (size[0] < 800 || her.bottom <= size[1]), 'and so is Terrie', her)
}))

// short enough to get round
for (const [size, most] of [[[1440, 900], 7], [[390, 844], 10.5]]) jobs.push(visit(`length at ${size[0]}px`, { size }, async (p, is) => {
  const long = await p.evaluate(() => document.documentElement.scrollHeight / innerHeight)
  is(long <= most, `no more than ${most} screens`, +long.toFixed(1))
}))

// wherever you stop, the page is finished: the same picture arriving from above and from below, and nothing still moving
for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`stopping anywhere at ${size[0]}px`, { size, query: now }, async (p, is) => {
  await walk(p)
  const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  const odd = []
  for (const part of [.07, .19, .33, .41, .58, .66, .83, .94]) {
    const y = Math.round(end * part)
    await jump(p, Math.max(0, y - 500)); await jump(p, y)
    const down = await p.screenshot()
    await jump(p, Math.min(end, y + 500)); await jump(p, y)
    const up = await p.screenshot()
    if (!down.equals(up)) odd.push(part)
  }
  is(!odd.length, 'the page looks the same however you got there', odd)
  is(await p.evaluate(() => document.getAnimations().length) === 0, 'and nothing is moving')
}))

// the bar is always there, and every link lands
for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`getting about at ${size[0]}px`, { size }, async (p, is) => {
  const phone = size[0] < 760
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

jobs.push(visit('see all', {}, async (p, is) => {
  const shown = (s) => p.$$eval(`${s} li`, (a) => a.filter((e) => e.offsetParent).length)
  is(await shown('#wall') === 10 && await shown('#rail') === 8, 'starts short', [await shown('#wall'), await shown('#rail')])
  await p.click('[data-more=wall]'); await p.click('[data-more=rail]')
  is(await shown('#wall') === 19 && await shown('#rail') === 18, 'then shows everything', [await shown('#wall'), await shown('#rail')])
}))

for (const size of [[1280, 800], [390, 844]]) jobs.push(visit(`no script at ${size[0]}px`, { size, javaScriptEnabled: false }, async (p, is) => {
  await walk(p, .8)
  is((await p.$$eval('#wall li, #rail li', (a) => a.filter((e) => e.offsetParent).length)) === 37, 'every tattoo and sketch is there')
  is(!await p.isVisible('.more'), 'and no button that does nothing')
  for (const s of ['h1', '.stops li', '[data-letter]', size[0] < 760 ? '.menu summary' : '.row a', 'footer a']) is(await p.isVisible(s), `${s} is there`)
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
  await p.click('#wall li:nth-child(2) a')
  is(await p.isVisible('[data-look]') && await credit() === 'Written by her husband', 'opens with its credit', await credit())
  await p.keyboard.press('ArrowRight')
  is(await credit() === 'Her and her grandmother', 'the arrow keys move on', await credit())
  for (let i = 0; i < 3; i++) await p.click('[data-step="-1"]')
  is(await credit() === 'Amour, in red ink', 'Back goes round to the last one', await credit())
  await p.waitForFunction(() => document.querySelector('[data-look-img]').naturalWidth > 0)
  is(!!await p.getAttribute('[data-look-img]', 'alt'), 'each is described')
  await p.keyboard.press('Escape')
  is(await p.isHidden('[data-look]'), 'Escape closes it')
  is(await p.evaluate(() => document.activeElement.dataset.credit) === 'Written by her husband', 'and you are back where you were')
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
