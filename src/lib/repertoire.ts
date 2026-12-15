import { Chess } from 'chess.js'
import raw from '../data/repertoire.json'

export type Opening = 'sicilian' | 'kings-indian'

export interface Variant {
  id: string
  opening: Opening
  group: string
  name: string
  trigger: string
  takeaway: string
  alternative: boolean
  moves: [san: string, comment: string][]
}

/** Un demi-coup, enrichi avec ce que calcule chess.js. */
export interface Ply {
  san: string
  comment: string
  from: string
  to: string
  /** Position avant le coup, sans les compteurs : sert à comparer deux positions. */
  key: string
}

export interface Line extends Variant {
  plies: Ply[]
  /** fens[n] = position après n demi-coups (fens[0] = position de départ). */
  fens: string[]
}

export const OPENINGS: Record<Opening, string> = {
  sicilian: 'Sicilian Defense',
  'kings-indian': "King's Indian Defense",
}

/** Ordre d'affichage des groupes. Un groupe inconnu s'affiche à la fin. */
const GROUP_ORDER = ['À apprendre en premier', 'Répertoire principal', 'Alternatives']

/** Deux ordres de coups différents donnent la même clé s'ils mènent à la même position. */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

export function buildLine(variant: Variant): Line {
  const chess = new Chess()
  const fens = [chess.fen()]
  const plies = variant.moves.map(([san, comment], i) => {
    const key = positionKey(chess.fen())
    let move
    try {
      move = chess.move(san, { strict: true })
    } catch {
      throw new Error(`${variant.name} (${variant.id}) : coup illégal n° ${i + 1}, « ${san} »`)
    }
    fens.push(chess.fen())
    return { san, comment, from: move.from, to: move.to, key }
  })
  return { ...variant, plies, fens }
}

export const variants = raw as unknown as Variant[]
export const lines: Line[] = variants.map(buildLine)

const byId = new Map(lines.map((l) => [l.id, l]))
export const getLine = (id: string): Line | undefined => byId.get(id)

export const linesOf = (opening: Opening): Line[] => lines.filter((l) => l.opening === opening)

export function groupsOf(opening: Opening): { group: string; lines: Line[] }[] {
  const groups = new Map<string, Line[]>()
  for (const line of linesOf(opening)) {
    groups.set(line.group, [...(groups.get(line.group) ?? []), line])
  }
  const rank = (g: string) => {
    const i = GROUP_ORDER.indexOf(g)
    return i === -1 ? GROUP_ORDER.length : i
  }
  return [...groups]
    .map(([group, ls]) => ({ group, lines: ls }))
    .sort((a, b) => rank(a.group) - rank(b.group))
}

/** Pour chaque position où les noirs jouent : les variantes qui y passent et leur réponse. */
const blackIndex = new Map<string, { line: Line; ply: Ply }[]>()
for (const line of lines) {
  line.plies.forEach((ply, i) => {
    if (i % 2 === 0) return
    blackIndex.set(ply.key, [...(blackIndex.get(ply.key) ?? []), { line, ply }])
  })
}

/** Variantes des données qui jouent ce coup noir à partir de la même position. */
export function linesPlaying(key: string, from: string, to: string): Line[] {
  return (blackIndex.get(key) ?? [])
    .filter(({ ply }) => ply.from === from && ply.to === to)
    .map(({ line }) => line)
}

export const isBlackPly = (index: number) => index % 2 === 1

/** « 4.Nxd4 » pour White, « ...Nf6 » pour les noirs. */
export function moveLabel(index: number, san: string): string {
  return isBlackPly(index) ? `...${san}` : `${index / 2 + 1}.${san}`
}
