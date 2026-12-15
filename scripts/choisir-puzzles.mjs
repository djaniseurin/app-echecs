// Choisit les exercices de l'onglet Tactique dans la base de puzzles de Lichess (licence CC0).
// Base : https://database.lichess.org/#puzzles
// Usage : zstd -dc lichess_db_puzzle.csv.zst | node scripts/choisir-puzzles.mjs
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'

const PER_THEME = 200
const BANDS = [400, 500, 600, 700, 800, 900]
const THEMES = ['hangingPiece', 'fork', 'pin', 'mateIn1', 'mateIn2']

/** Un exercice n'a qu'un seul thème parmi les cinq, pour que l'étiquette ne soit pas ambiguë. */
function themeOf(tags) {
  const ours = THEMES.filter((t) => tags.includes(t))
  if (tags.includes('mateIn1')) return 'mateIn1'
  if (tags.includes('mateIn2')) return 'mateIn2'
  if (ours.length !== 1 || tags.some((t) => /mate/i.test(t))) return null
  return ours[0]
}

const pools = Object.fromEntries(THEMES.map((t) => [t, BANDS.map(() => [])]))
let header
for await (const row of createInterface({ input: process.stdin })) {
  // Aucun champ de la base ne contient de virgule ni de guillemet.
  const cells = row.split(',')
  if (!header) {
    header = cells
    continue
  }
  const r = Object.fromEntries(header.map((h, i) => [h, cells[i]]))
  const rating = Number(r.Rating)
  if (rating < 400 || rating > 1000) continue
  if (r.RatingDeviation > 100 || r.Popularity < 85 || r.NbPlays < 300) continue
  const moves = r.Moves.split(' ')
  // Au plus trois coups à trouver, et jamais de promotion en autre chose qu'une Queen.
  if (moves.length > 6 || moves.some((m) => /[rbn]$/.test(m[4] ?? ''))) continue
  const theme = themeOf(r.Themes.split(' '))
  if (!theme) continue
  const band = Math.min(BANDS.length - 1, Math.floor((rating - 400) / 100))
  pools[theme][band].push({ id: r.PuzzleId, fen: r.FEN, moves: r.Moves, rating, theme, score: r.Popularity * 1e7 + Number(r.NbPlays) })
}

const chosen = []
for (const theme of THEMES) {
  const bands = pools[theme].map((b) => b.sort((a, c) => c.score - a.score))
  // Autant d'exercices par tranche de 100 points ; ce qui manque passe aux tranches suivantes.
  const take = bands.map(() => 0)
  while (take.reduce((a, b) => a + b) < PER_THEME) {
    const open = take.flatMap((n, i) => (n < bands[i].length ? [i] : []))
    if (!open.length) throw new Error(`Pas assez d'exercices : ${theme}`)
    const i = open.reduce((best, k) => (take[k] < take[best] ? k : best))
    take[i]++
  }
  console.log(theme, take)
  bands.forEach((b, i) => chosen.push(...b.slice(0, take[i])))
}

for (const p of chosen) {
  const chess = new Chess(p.fen)
  for (const m of p.moves.split(' ')) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
  if (p.theme.startsWith('mate') && !chess.isCheckmate()) throw new Error(`${p.id} ne finit pas par un mat`)
}
chosen.sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1))
writeFileSync(
  'src/data/puzzles.json',
  `[\n${chosen.map(({ score: _, ...p }) => JSON.stringify(p)).join(',\n')}\n]\n`,
)
console.log(chosen.length, 'exercices')
