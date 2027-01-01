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

const visit = async (name, { size = [1280, 800], query = '', seen = true, ...opts }, test) => {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, permissions: ['clipboard-read', 'clipboard-write'], ...opts })
  const p = await c.newPage()
  p.on('pageerror', (e) => bad.push(`${name}: ${e.message}`))
  p.on('response', (r) => r.status() >= 400 && bad.push(`${name}: ${r.status()} ${r.url()}`))
  if (seen && opts.javaScriptEnabled !== false) await p.addInitScript(() => sessionStorage.setItem('seen', '1'))
  try { await p.goto(home + query); await test(p, (ok, what, got) => is(ok, `${name}: ${what}`, got)) } catch (e) { bad.push(`${name}: ${e.message.split('\n')[0]}`) }
  await c.close()
}
const jump = (p, y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y)
const walk = async (p, step = .6) => {
  for (let y = 0; y < await p.evaluate(() => document.documentElement.scrollHeight); y += Math.round(p.viewportSize().height * step)) { await jump(p, y); await p.waitForTimeout(70) }
}

const jobs = []

for (const w of [320, 390, 768, 1024, 1440, 1920]) jobs.push(visit(`${w}px`, { size: [w, w < 600 ? 780 : 900] }, async (p, is) => {
  await walk(p)
  await p.waitForTimeout(500)
  const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('.strip, svg') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName).slice(0, 4))
  is(!wide.length, 'nothing runs off the side', wide)
  const blank = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.alt))
  is(!blank.length, 'every picture loads', blank)
}))

jobs.push(visit('opening', { seen: false }, async (p, is) => {
  is(await p.evaluate(() => document.documentElement.classList.contains('intro')), 'starts on blank paper')
  await p.waitForTimeout(6200)
  is(await p.evaluate(() => !document.documentElement.classList.contains('intro') && getComputedStyle(document.querySelector('.say')).opacity === '1' && getComputedStyle(document.querySelector('.hero img')).opacity === '1'), 'ends on the photograph and words')
  is(await p.evaluate(() => { const a = document.querySelector('.hero .ink').getBoundingClientRect(), b = document.querySelector('.hero img').getBoundingClientRect(); return Math.abs(a.left - b.left) + Math.abs(a.top - b.top) < 1 }), 'the line sits exactly on the photograph')
}))
jobs.push(visit('opening, interrupted', { seen: false }, async (p, is) => {
  await p.waitForTimeout(700)
  await p.mouse.wheel(0, 200)
  await p.waitForTimeout(2000)
  is(await p.evaluate(() => getComputedStyle(document.querySelector('.say')).opacity === '1'), 'scrolling skips to the end')
}))

jobs.push(visit('tattoos', {}, async (p, is) => {
  await p.waitForSelector('.stage.live')
  for (const id of await p.$$eval('.plate[data-ink]', (a) => a.map((e) => e.dataset.ink))) {
    const top = await p.$eval(`.plate[data-ink=${id}] .frame`, (e) => { const r = e.getBoundingClientRect(); return r.top + scrollY + r.height / 2 - innerHeight * .48 })
    await jump(p, top)
    await p.waitForTimeout(950)
    const o = await p.$eval(`.plate[data-ink=${id}] img`, (e) => +getComputedStyle(e).opacity)
    is(o > .97, `${id} has become a photograph by the middle of the screen`, o)
  }
  const y = await p.$eval('.stage', (e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.height] })
  await jump(p, y[0] + y[1] * .35)
  await p.waitForTimeout(900)
  is(await p.$eval('.stage img', (e) => +e.style.opacity < .1), 'the portrait is being drawn')
  await jump(p, y[0] + y[1] - 820)
  await p.waitForTimeout(1100)
  is(await p.$eval('.stage img', (e) => +e.style.opacity > .97), 'the portrait has become a photograph')
}))

const whole = async (p, is) => {
  await walk(p, .8)
  const hidden = await p.evaluate(() => [...document.images].filter((i) => +getComputedStyle(i).opacity < 1).length)
  is(!hidden, 'every photograph is visible', hidden)
  is(await p.isVisible('h1') && await p.isVisible('[data-letter]') && await p.isVisible('#dates li'), 'words, dates and letter are all there')
}
jobs.push(visit('reduced motion', { reducedMotion: 'reduce', seen: false }, whole))
jobs.push(visit('no script', { javaScriptEnabled: false }, async (p, is) => {
  is(await p.isVisible('h1') && await p.isVisible('.hero img') && await p.isVisible('[data-letter]'), 'the page is complete')
  is(!(await p.isVisible('#try')), 'the arm stays away')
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

for (const phone of [false, true]) jobs.push(visit(phone ? 'arm, phone' : 'arm', phone ? { size: [390, 844], hasTouch: true, isMobile: true } : {}, async (p, is) => {
  const read = () => text(p, '[data-read]')
  await p.locator('.bench').scrollIntoViewIfNeeded()
  is(await read() === 'About 10 cm, inner forearm, reading along the arm.', 'starts with Grandma’s line', await read())
  const at = async (s) => { await p.locator(s).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(80); return p.locator(s).boundingBox() }
  let b = await at('.words-on .hit')
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + 300, b.y + b.height / 2, { steps: 5 }); await p.mouse.up()
  is(/wrist/.test(await read()), 'dragging it along reaches the wrist', await read())
  await p.fill('[data-size]', '5.5')
  is((await read()).startsWith('About 5½ cm'), 'the size changes', await read())
  await p.click('[data-mode=write]')
  b = await at('[data-pad] canvas')
  for (const o of [0, 60]) { await p.mouse.move(b.x + 40 + o, b.y + 50); await p.mouse.down(); await p.mouse.move(b.x + 70 + o, b.y + 130, { steps: 6 }); await p.mouse.move(b.x + 95 + o, b.y + 60, { steps: 6 }); await p.mouse.up() }
  is(await p.$eval('.words-on image', (e) => e.getAttribute('href').length > 400), 'writing appears on the arm')
  await p.setInputFiles('[data-file]', new URL('../research/photos/champagne.jpg', import.meta.url).pathname)
  await p.waitForFunction(() => document.querySelector('[data-pad]').classList.contains('pic'))
  b = await at('[data-pad] canvas')
  await p.mouse.move(b.x + b.width * .2, b.y + b.height * .7); await p.mouse.down(); await p.mouse.move(b.x + b.width * .91, b.y + b.height * .93, { steps: 6 }); await p.mouse.up()
  await p.waitForTimeout(300)
  const ratio = await p.$eval('.words-on image', (e) => e.getAttribute('width') / e.getAttribute('height'))
  is(ratio > 2.2 && ratio < 6, 'a photo of a note is lifted off the paper', ratio)
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-save]')])
  is(d.suggestedFilename() === 'my-tattoo-idea.png', 'the picture saves')
  if (process.env.SHOTS) { await d.saveAs(`${process.env.SHOTS}/saved-${phone ? 'phone' : 'desk'}.png`); await at('.bench'); await p.screenshot({ path: `${process.env.SHOTS}/arm-${phone ? 'phone' : 'desk'}.png`, fullPage: false }) }
  await p.click('[data-use]')
  is(/wrist|forearm/.test(await p.inputValue('[name=where]')) && await p.inputValue('[name=size]') === '5.5', 'size and place go into the letter')
}))

await Promise.all(jobs)
await browser.close()
server.close()
console.log(`${passed} checks passed${bad.length ? `, ${bad.length} failed:\n  ${bad.join('\n  ')}` : ''}`)
process.exit(bad.length ? 1 : 0)
