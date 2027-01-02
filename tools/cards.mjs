// Prints the link preview (og.jpg) and the icons from the same ink and lettering as the page.
//
//     node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const json = (f) => JSON.parse(readFileSync(new URL(`../content/${f}.json`, import.meta.url)))
const uri = (f, type = 'image/webp') => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const lips = json('lips')

const [x, y, w, h] = lips.viewBox.split(' ').map(Number)
const side = w * 1.08
const box = (s) => `${x - (s - w) / 2} ${y - (s - h) / 2} ${s} ${s}`
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box(side)}"><path fill="#b80c35" d="${lips.shape}"/><path fill="#15110f" stroke="#fff" stroke-width="9" paint-order="stroke" d="${lips.bolt}"/></svg>`
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box(w * 1.24)}"><path fill="#f7f1e8" fill-rule="evenodd" d="${lips.lips}"/><path fill="#15110f" d="${lips.bolt}"/></svg>`
writeFileSync(new URL('favicon.svg', root), icon)

const browser = await chromium.launch()
const shot = async (width, height, html, file, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(`<style>@font-face { font-family: Cut; src: url(${uri('fonts/Londrina-900.woff2', 'font/woff2')}) } @font-face { font-family: Worn; src: url(${uri('fonts/Averia-400.woff2', 'font/woff2')}) } * { margin: 0; box-sizing: border-box } svg { display: block } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative }</style>${html}`)
  await page.evaluate(() => Promise.all([document.fonts.load('40px Cut'), document.fonts.load('40px Worn'), ...[...document.images].map((i) => i.decode())]))
  await page.waitForTimeout(200)
  await page.screenshot({ path: new URL(file, root).pathname, ...opts })
  await page.close()
  console.log(file, Math.round(statSync(new URL(file, root)).size / 1024) + 'KB')
}
await Promise.all([
  shot(1200, 630, `<style>
    body { background: url(${uri('img/press.webp')}) 0 0/320px #f7f1e8; color: #15110f }
    h1 { position: absolute; left: 64px; top: 74px; font: 400 136px/.98 Worn; letter-spacing: -.015em }
    p { position: absolute; left: 68px; top: 372px; font: 400 37px/1.32 Worn }
    b { position: absolute; left: 68px; bottom: 56px; font: 400 40px/1 Cut; text-transform: uppercase; color: #b80c35 }
    div { position: absolute; right: 0; top: 0; width: 470px; height: 630px; background: url(${uri('img/press.webp')}) 0 0/320px #b80c35; overflow: hidden }
    img { position: absolute; left: 6px; top: 34px; width: 458px }
  </style>
  <h1>Guide me.<br>I draw.</h1>
  <p>Handwriting and fine line tattoos,<br>drawn with you. London.</p>
  <b>Terrie Titouu Tattoo</b>
  <div><img src="${uri('img/print-skin-900.webp')}"><img src="${uri('img/print-black-900.webp')}"></div>`, 'og.jpg', { type: 'jpeg', quality: 86 }),
  shot(180, 180, `<div style="width:180px;background:#b80c35">${tile}</div>`, 'apple-touch-icon.png'),
  shot(32, 32, `<div style="width:32px">${icon}</div>`, 'favicon-32.png', { omitBackground: true }),
])
await browser.close()
