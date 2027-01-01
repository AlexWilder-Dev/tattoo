// Draws the link preview (og.jpg) and the icons from the same photo, trace and lettering as the page.
//
//     node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { hand } from '../src/hand.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const json = (f) => JSON.parse(readFileSync(new URL(`../content/${f}.json`, import.meta.url)))
const uri = (f, type) => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const font = [['400', 'normal'], ['400i', 'italic']].map(([f, s]) => `@font-face { font-family: C; font-style: ${s}; src: url(${uri(`fonts/Fell-${f}.woff2`, 'font/woff2')}) }`).join('') + hand()
const lips = json('lips'), { champagne } = json('traces')
const mark = `<svg viewBox="${lips.viewBox}"><path fill="#b30a33" fill-rule="evenodd" d="${lips.lips}"/><path fill="#15110f" d="${lips.bolt}"/></svg>`

const [x, y, w, h] = lips.viewBox.split(' ').map(Number)
const side = w * 1.08
const icon = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - (side - w) / 2} ${y - (side - h) / 2} ${side} ${side}">${fill ? `<rect x="-999" y="-999" width="2999" height="2999" fill="${fill}"/>` : ''}<path fill="#b30a33" d="${lips.shape}"/><path fill="#15110f" stroke="#fff" stroke-width="9" paint-order="stroke" d="${lips.bolt}"/></svg>`
writeFileSync(new URL('favicon.svg', root), icon())

const browser = await chromium.launch()
const shot = async (width, height, html, file, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(`<style>${font} * { margin: 0; box-sizing: border-box } svg { display: block } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: #fff; color: #15110f }</style>${html}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(150)
  await page.screenshot({ path: new URL(file, root).pathname, ...opts })
  await page.close()
  console.log(file, Math.round(statSync(new URL(file, root)).size / 1024) + 'KB')
}
await Promise.all([
  shot(1200, 630, `<style>
    body { background: #faf8f5 url(${uri('img/paper.webp', 'image/webp')}) 0 0/480px }
    .arm { position: absolute; right: -34px; top: -30px; width: 690px; height: 690px; mask: var(--torn-1) 0 0/100% 100% } .arm > * { position: absolute; inset: 0; width: 100%; height: 100% }
    .mark { position: absolute; left: 46px; top: 48px; width: 150px }
    h1 { position: absolute; left: 44px; top: 190px; font: 400 90px/1.05 C; letter-spacing: -.012em }
    p { position: absolute; left: 46px; bottom: 40px; font: 400 31px/1.25 C }
  </style>
  <div class="arm"><img src="${uri('img/champagne-828.webp', 'image/webp')}"><svg viewBox="0 0 1000 ${champagne.h}" fill="none" stroke="#15110f" stroke-linecap="round" stroke-linejoin="round" stroke-width="${champagne.line}">${champagne.strokes.map((d) => `<path d="${d}"/>`).join('')}</svg></div>
  <div class="mark">${mark}</div>
  <h1>Her<br>grandma’s<br>handwriting.</h1>
  <p>Terrie Titouu Tattoo<br><i>London, and on the road</i></p>`, 'og.jpg', { type: 'jpeg', quality: 86 }),
  shot(180, 180, `<div style="width:180px">${icon('#fff')}</div>`, 'apple-touch-icon.png'),
  shot(32, 32, `<div style="width:32px">${icon()}</div>`, 'favicon-32.png', { omitBackground: true }),
])
await browser.close()
