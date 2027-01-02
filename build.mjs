// Builds dist/ from content/ and src/. No dependencies: node build.mjs
//
// SITE_URL    where the site will live, with a trailing slash

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { page } from './src/page.mjs'
import { hand } from './src/hand.mjs'

const url = process.env.SITE_URL || 'https://alexwilder-dev.github.io/tattoo/'
const at = (f) => new URL(f, import.meta.url)
const read = (f) => readFileSync(at(f), 'utf8')
const json = (f) => JSON.parse(read(f))
const stamp = (s) => createHash('sha256').update(s).digest('hex').slice(0, 8)

const site = json('content/site.json')
const dates = json('content/dates.json')
const work = json('content/work.json')
const images = json('content/images.json')
const lips = json('content/lips.json')
const { print } = json('content/prints.json')

// Stop here rather than publish a page with a hole in it
for (const t of work.tattoos) {
  if (!images[t.id]) throw new Error(`${t.id}: no image. Run python3 tools/images.py`)
  if (!t.alt || !t.from) throw new Error(`${t.id}: needs alt and from in content/work.json`)
}
for (const [id] of work.sketches) if (!existsSync(at(`public/img/${id}.webp`))) throw new Error(`${id}: no sketch image`)
for (const s of dates.stops) {
  if (!['full', 'open', 'dated', 'soon'].includes(s.status)) throw new Error(`${s.place}: unknown status "${s.status}"`)
  for (const d of [s.from, s.to]) if (d && !/^\d{4}-\d\d-\d\d$/.test(d)) throw new Error(`${s.place}: "${d}" is not a date like 2027-01-05`)
}

// how many of each are shown before "See all"
const short = `.js [data-wall]:not(.all) li:nth-child(n + ${work.first + 1}) { display: none }\n`
const css = hand() + read('src/site.css') + short
const js = read('src/site.js')
const demo = new URL(url).hostname.endsWith('github.io')

rmSync(at('dist'), { recursive: true, force: true })
mkdirSync(at('dist'))
cpSync(at('public'), at('dist'), { recursive: true })
writeFileSync(at('dist/site.css'), css)
writeFileSync(at('dist/site.js'), js)
writeFileSync(at('dist/index.html'), page({ site, dates, work, images, print, lips, url, demo, v: { css: stamp(css), js: stamp(js) } }))
writeFileSync(at('dist/robots.txt'), 'User-agent: *\nAllow: /\n')
console.log(`Built dist/ for ${url}`)
