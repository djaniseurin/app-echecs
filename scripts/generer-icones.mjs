// Fabrique les icônes à partir du Knight de src/data/pieces.json, avec le Chrome de l'ordinateur.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const { knight } = JSON.parse(readFileSync('src/data/pieces.json', 'utf8'))
const svg = (scale, radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="${radius}" fill="#2d3187"/>
<g transform="translate(50 50) scale(${scale}) translate(-51 -51)" fill="#fff" stroke="#20214a" stroke-width="4" stroke-linejoin="round">
${knight.replace('class="e"', 'fill="#20214a" stroke="none"')}
</g></svg>`

writeFileSync('public/icone.svg', svg(0.86, 22))
const browser = await chromium.launch({ channel: 'chrome' })
for (const [name, size, scale, radius] of [
  ['icone-192', 192, 0.86, 22],
  ['icone-512', 512, 0.86, 22],
  ['icone-maskable-512', 512, 0.68, 0],
  ['apple-touch-icon', 180, 0.8, 0],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg(scale, radius)}`)
  await page.screenshot({ path: `public/${name}.png`, omitBackground: true })
  await page.close()
}
await browser.close()
