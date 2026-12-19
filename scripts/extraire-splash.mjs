// Recopie tel quel le splash animé (le <svg class="sp">, le titre, et le CSS de <style id="splash-css">)
// depuis splash-eclosion.html vers src/splash/. Le bouton « Rejouer » et son script ne sont pas repris.
// Usage : node scripts/extraire-splash.mjs chemin/vers/splash-eclosion.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const html = readFileSync(process.argv[2], 'utf8')
const css = html.match(/^<style id="splash-css">([\s\S]*?)<\/style>/m)[1]
const body = html.match(/<div class="splash" id="splash">([\s\S]*?)<\/div>\s*<button class="rejouer"/)[1]
mkdirSync('src/splash', { recursive: true })
// Seul changement : les noms d'animation reçoivent le préfixe « sp- ». Le kit de design a déjà des
// animations « eclat » et « balance », différentes : sans préfixe, l'une remplacerait l'autre.
const names = [...css.matchAll(/@keyframes ([a-z-]+)/g)].map((m) => m[1])
// Mot par mot : « battement » et « battement-d » sont deux animations différentes.
const prefix = (text) => text.replace(/[a-z][a-z-]*/g, (word) => (names.includes(word) ? `sp-${word}` : word))
const scoped = css
  .replace(/@keyframes ([a-z-]+)/g, (m, name) => `@keyframes sp-${name}`)
  .replace(/animation(-name)?:([^;}]*)/g, (m, name, value) => `animation${name ?? ''}:${prefix(value)}`)
writeFileSync('src/splash/splash.css', `/* Recopié de splash-eclosion.html (style splash-css). Seul changement : animations préfixées « sp- ». */\n${scoped.trim()}\n`)
writeFileSync('src/splash/splash.html', `${body.trim()}\n`)
console.log(`CSS : ${css.length} caractères, dessin et titre : ${body.length} caractères`)

// Première image du splash (l'œuf intact sur son socle), en fond de page pendant le chargement :
// l'œuf est visible dès la première image affichée, au même endroit que l'œuf animé, puis celui-ci le recouvre.
const lines = body.trim().split('\n')
const style = lines[1].match(/^<style>[^<]*<\/style>/)[0]
const socle = lines.find((l) => l.startsWith('<rect '))
const oeuf = lines.find((l) => l.startsWith('<g class="oeuf">'))
writeFileSync(
  'src/splash/oeuf-depart.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${style.replace('</style>', '.fissure{display:none}</style>')}\n${socle}\n${oeuf.replace(/<\/svg>.*$/, '')}\n</svg>\n`,
)
console.log('Première image : src/splash/oeuf-depart.svg')
