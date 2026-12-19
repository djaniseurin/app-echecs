// Extrait les dessins du kit de design vers src/art/, sans modifier les tracés.
// Usage : node scripts/extraire-dessins.mjs kit-design-mes-ouvertures.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const html = readFileSync(process.argv[2] ?? 'kit-design-mes-ouvertures.html', 'utf8')
mkdirSync('src/art', { recursive: true })

// 1. Un fichier par <symbol> : dragon, lieux et icônes. Les pièces viennent déjà de src/data/pieces.json.
let count = 0
for (const m of html.matchAll(/<symbol id="((?:dragon|lieu|ic)-[a-z0-9-]+)"[^>]*>[\s\S]*?<\/symbol>/g)) {
  writeFileSync(`src/art/${m[1]}.svg`, `${m[0]}\n`)
  count++
}

// 2. Les cartes : couleur, hauteur, bord et décor de chaque zone, position horizontale de chaque étape.
const cartes = {}
for (const opening of ['sicilian', 'kings-indian']) {
  const start = html.indexOf(`id="ecran-carte-${opening}"`)
  const end = html.indexOf('</figure>', start)
  const fig = html.slice(start, end)
  const zones = [...fig.matchAll(/<section class="zone" style="([^"]*)">([\s\S]*?)<\/section>/g)].map(([, style, body]) => {
    const css = Object.fromEntries(style.split(';').filter(Boolean).map((d) => d.split(':').map((s) => s.trim())))
    const bord = body.match(/<svg class="bord"[^>]*>([\s\S]*?)<\/svg>/)
    const decor = body.match(/<svg class="decor" viewBox="([^"]*)"[^>]*>([\s\S]*?)<\/svg>/)
    return {
      height: parseInt(css.height),
      background: css.background,
      color: css.color ?? null,
      bord: bord ? bord[1].trim() : null,
      viewBox: decor[1],
      decor: decor[2].trim(),
      title: body.match(/<h2>([^<]*)<\/h2>/)[1],
      subtitle: body.match(/<p>([^<]*)<\/p>/)[1].replace(/&#39;|&apos;/g, "'"),
    }
  })
  const lefts = [...fig.matchAll(/<a class="etape [a-z]+" style="left:(\d+)%;top:(\d+)px">/g)].map((m) => Number(m[1]))
  cartes[opening] = { zones, lefts }
}
writeFileSync('src/art/cartes.json', `${JSON.stringify(cartes, null, 2)}\n`)
console.log(`${count} dessins, cartes : ${Object.entries(cartes).map(([k, v]) => `${k} ${v.zones.length} zones ${v.lefts.length} étapes`).join(', ')}`)
