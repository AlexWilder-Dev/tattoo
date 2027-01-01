// Draws the link preview (og.jpg) and the icons from the same photo, paper and lettering as the page.
//
//     node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const json = (f) => JSON.parse(readFileSync(new URL(`../content/${f}.json`, import.meta.url)))
const uri = (f, type) => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const font = [['400', 'normal'], ['400i', 'italic']].map(([f, s]) => `@font-face { font-family: C; font-style: ${s}; src: url(${uri(`fonts/Double-${f}.woff2`, 'font/woff2')}) }`).join('')
const lips = json('lips')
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
    body { background: #faf7f2 url(${uri('img/paper.webp', 'image/webp')}) 0 0/480px }
    .sheet { position: absolute; right: -16px; top: 22px; width: 626px; height: 586px; padding: 28px }
    .sheet::before { content: ''; position: absolute; inset: -20px; z-index: -1; border: 45px solid transparent; border-image: url(${uri('img/sheet.webp', 'image/webp')}) 90 / 45px round; background: linear-gradient(#fefcf8, #fefcf8) 50%/calc(100% - 62px) calc(100% - 62px) no-repeat border-box }
    .sheet::after { content: ''; position: absolute; inset: 5px; background: url(${uri('img/grain.webp', 'image/webp')}) 0 0/230px }
    img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; mask: url(${uri('img/print-1.webp', 'image/webp')}) 0 0/100% 100% }
    .mark { position: absolute; left: 48px; top: 48px; width: 130px }
    h1 { position: absolute; left: 46px; top: 184px; font: 400 92px/1.02 C; letter-spacing: -.016em }
    p { position: absolute; left: 48px; bottom: 40px; font: 400 31px/1.25 C } p i { color: #655c57 }
  </style>
  <div class="sheet"><img src="${uri('img/champagne-1600.webp', 'image/webp')}"></div>
  <div class="mark">${mark}</div>
  <h1>Her<br>grandma’s<br>handwriting.</h1>
  <p>Terrie Titouu Tattoo<br><i>London, and on the road</i></p>`, 'og.jpg', { type: 'jpeg', quality: 86 }),
  shot(180, 180, `<div style="width:180px">${icon('#fff')}</div>`, 'apple-touch-icon.png'),
  shot(32, 32, `<div style="width:32px">${icon()}</div>`, 'favicon-32.png', { omitBackground: true }),
])
await browser.close()
