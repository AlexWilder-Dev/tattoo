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
const traces = json('content/traces.json')
const lips = json('content/lips.json')
const prints = json('content/prints.json')
const letters = json('content/letters.json')

// Stop here rather than publish a page with a hole in it
const tiles = [...work.handwriting, ...work.pictures, ...work.more]
const drawn = [work.scene, ...tiles.filter((t) => traces[t.id])]
if (!drawn.some((d) => d.id === 'hands')) drawn.push({ id: 'hands' })
for (const p of [work.scene, ...tiles]) {
  if (!images[p.id]) throw new Error(`${p.id}: no image. Run python3 tools/images.py`)
  if (!p.alt || !(p.from || p.words)) throw new Error(`${p.id}: needs alt, and who it is from, in content/work.json`)
}
for (const [id] of work.sketches) if (!existsSync(at(`public/img/${id}.webp`))) throw new Error(`${id}: no sketch image`)
for (const s of dates.stops) {
  if (!['full', 'open', 'dated', 'soon'].includes(s.status)) throw new Error(`${s.place}: unknown status "${s.status}"`)
  for (const d of [s.from, s.to]) if (d && !/^\d{4}-\d\d-\d\d$/.test(d)) throw new Error(`${s.place}: "${d}" is not a date like 2027-01-05`)
}

for (const p of drawn) if (!traces[p.id]) throw new Error(`${p.id}: not traced yet. Run python3 tools/trace.py ${p.id}`)

const css = hand() + read('src/site.css')
const js = read('src/site.js')
const lifted = json('content/ink.json')
const line = ({ id, level }, t) => {
  if (lifted[id]?.long.length !== t.strokes.length) throw new Error(`${id}: run python3 tools/ink.py ${id}`)
  return [t.h, t.line, t.strokes, lifted[id].long, lifted[id].box, ...(level ? [level] : [])]
}
const ink = JSON.stringify(Object.fromEntries(drawn.map((d) => [d.id, line(d, traces[d.id])])))
const demo = new URL(url).hostname.endsWith('github.io')

rmSync(at('dist'), { recursive: true, force: true })
mkdirSync(at('dist'))
cpSync(at('public'), at('dist'), { recursive: true })
writeFileSync(at('dist/site.css'), css)
writeFileSync(at('dist/site.js'), js)
writeFileSync(at('dist/ink.json'), ink)
writeFileSync(at('dist/index.html'), page({ site, dates, work, images, prints, letters, lips, traced: new Set(drawn.map((d) => d.id)), url, demo, v: { css: stamp(css), js: stamp(js), ink: stamp(ink) } }))
writeFileSync(at('dist/robots.txt'), 'User-agent: *\nAllow: /\n')
console.log(`Built dist/ for ${url}`)
