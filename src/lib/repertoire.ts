import { Chess } from 'chess.js'
import rawOpenings from '../data/ouvertures.json'
import raw from '../data/repertoire.json'

/** Identifiant d'une ouverture, tel que dans ouvertures.json (« sicilian », « ruy-lopez »…). */
export type Opening = string
/** Camp joué : « w » les blancs, « b » les noirs. */
export type Side = 'w' | 'b'

export interface OpeningInfo {
  id: Opening
  name: string
  shortName: string
  /** Camp que tu joues dans cette ouverture. */
  side: Side
  against: string
  ideas: { title: string; text: string }[]
}

export const openings: OpeningInfo[] = (rawOpenings as unknown as (Omit<OpeningInfo, 'side'> & { side: string })[]).map(
  ({ id, name, shortName, side, against, ideas }) => ({ id, name, shortName, side: side === 'white' ? 'w' : 'b', against, ideas }),
)
const openingById = new Map(openings.map((o) => [o.id, o]))
export const getOpening = (id: string | undefined): OpeningInfo | undefined => (id ? openingById.get(id) : undefined)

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
  /** Ton camp dans cette variante. */
  side: Side
  plies: Ply[]
  /** fens[n] = position après n demi-coups (fens[0] = position de départ). */
  fens: string[]
}

export const OPENINGS: Record<Opening, string> = Object.fromEntries(openings.map((o) => [o.id, o.name]))

/** Ordre d'affichage des groupes. Un groupe inconnu s'affiche à la fin. */
export const GROUP_ORDER = [
  'À apprendre en premier',
  'Répertoire principal',
  'Si Black ne joue pas 2...Nc6',
  'Pièges à connaître',
  'Alternatives',
]
export const TRAPS = 'Pièges à connaître'
export const groupRank = (g: string) => {
  const i = GROUP_ORDER.indexOf(g)
  return i === -1 ? GROUP_ORDER.length : i
}

/** Deux ordres de coups différents donnent la même clé s'ils mènent à la même position. */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

export function buildLine(variant: Variant): Line {
  const side = getOpening(variant.opening)?.side ?? 'b'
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
  return { ...variant, side, plies, fens }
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
  return [...groups]
    .map(([group, ls]) => ({ group, lines: ls }))
    .sort((a, b) => groupRank(a.group) - groupRank(b.group))
}

/** Les coups de la partie sont joués par les blancs aux indices pairs, par les noirs aux indices impairs. */
export const isBlackPly = (index: number) => index % 2 === 1
/** Vrai si le demi-coup n° index (à partir de 0) est un coup de ton camp. */
export const isMine = (line: Pick<Line, 'side'>, index: number) => isBlackPly(index) === (line.side === 'b')
/** Nombre de coups de ton camp dans les `count` premiers demi-coups. */
export const myMoves = (line: Pick<Line, 'side'>, count: number) => (line.side === 'b' ? Math.floor(count / 2) : Math.ceil(count / 2))

/** Pour chaque position où tu joues : les variantes qui y passent et ta réponse. */
const myIndex = new Map<string, { line: Line; ply: Ply }[]>()
for (const line of lines) {
  line.plies.forEach((ply, i) => {
    if (!isMine(line, i)) return
    myIndex.set(ply.key, [...(myIndex.get(ply.key) ?? []), { line, ply }])
  })
}

/** Variantes des données qui jouent ce coup, pour ton camp, à partir de la même position. */
export function linesPlaying(key: string, from: string, to: string): Line[] {
  return (myIndex.get(key) ?? [])
    .filter(({ ply }) => ply.from === from && ply.to === to)
    .map(({ line }) => line)
}

/** « 4.Nxd4 » pour un coup blanc, « ...Nf6 » pour un coup noir. */
export function moveLabel(index: number, san: string): string {
  return isBlackPly(index) ? `...${san}` : `${index / 2 + 1}.${san}`
}
