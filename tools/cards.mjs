// Prints the link preview (og.jpg) and the icons from the same ink and lettering as the page.
//
//     node tools/cards.mjs      needs Playwright

import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')

const root = new URL('../public/', import.meta.url)
const json = (f) => JSON.parse(readFileSync(new URL(`../content/${f}.json`, import.meta.url)))
const uri = (f, type = 'image/webp') => `data:${type};base64,${readFileSync(new URL(f, root)).toString('base64')}`
const lips = json('lips'), letters = json('letters')
const big = (text, style) => {
  let x = 0, shapes = ''
  for (const c of text) { if (letters.shape[c]) shapes += `<path transform="translate(${x})" d="${letters.shape[c]}"/>`; x += letters.wide[c] }
  return `<svg class="big" style="${style}" viewBox="2 -26 ${x - 4} ${letters.cap + 52}" preserveAspectRatio="none">${shapes}</svg>`
}

const [x, y, w, h] = lips.viewBox.split(' ').map(Number)
const side = w * 1.08
const box = (s) => `${x - (s - w) / 2} ${y - (s - h) / 2} ${s} ${s}`
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box(side)}"><path fill="#b80c35" d="${lips.shape}"/><path fill="#15110f" stroke="#fff" stroke-width="9" paint-order="stroke" d="${lips.bolt}"/></svg>`
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box(w * 1.24)}"><path fill="#f7f1e8" fill-rule="evenodd" d="${lips.lips}"/><path fill="#15110f" d="${lips.bolt}"/></svg>`
writeFileSync(new URL('favicon.svg', root), icon)

const browser = await chromium.launch()
const shot = async (width, height, html, file, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(`<style>@font-face { font-family: Cut; src: url(${uri('fonts/Londrina-300.woff2', 'font/woff2')}) } * { margin: 0; box-sizing: border-box } svg { display: block } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative }</style>${html}`)
  await page.evaluate(() => Promise.all([document.fonts.load('40px Cut'), ...[...document.images].map((i) => i.decode())]))
  await page.waitForTimeout(200)
  await page.screenshot({ path: new URL(file, root).pathname, ...opts })
  await page.close()
  console.log(file, Math.round(statSync(new URL(file, root)).size / 1024) + 'KB')
}
await Promise.all([
  shot(1200, 630, `<style>
    body { background: url(${uri('img/press.webp')}) 0 0/320px #b80c35 }
    .big { position: absolute; left: 36px; width: 668px; height: 196px; fill: #f7f1e8 }
    img { position: absolute; left: 682px; top: 34px; width: 500px }
    p { position: absolute; left: 36px; top: 478px; font: 400 54px/1.04 Cut; text-transform: uppercase; color: #f7f1e8 }
  </style>
  ${big('GUIDE ME.', 'top:34px')}${big('I DRAW.', 'top:246px')}
  <img src="${uri('img/print-skin-900.webp')}"><img src="${uri('img/print-black-900.webp')}">
  <p>Handwriting and fine<br>line tattoos, London</p>`, 'og.jpg', { type: 'jpeg', quality: 86 }),
  shot(180, 180, `<div style="width:180px;background:#b80c35">${tile}</div>`, 'apple-touch-icon.png'),
  shot(32, 32, `<div style="width:32px">${icon}</div>`, 'favicon-32.png', { omitBackground: true }),
])
await browser.close()
