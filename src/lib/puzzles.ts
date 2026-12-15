import { Chess } from 'chess.js'
import raw from '../data/puzzles.json'
import type { Day } from './dates'
import type { Progress } from './progress'

export const THEMES = {
  hangingPiece: {
    name: 'Pièce en prise',
    text: "Une pièce adverse n'est pas défendue, ou pas assez : prends-la.",
  },
  fork: { name: 'Fourchette', text: 'Une seule de tes pièces en attaque plusieurs à la fois.' },
  pin: {
    name: 'Clouage',
    text: 'Une pièce ne peut pas bouger sans exposer une pièce plus importante derrière elle.',
  },
  mateIn1: { name: 'Mat en 1', text: 'Un seul coup suffit pour mater.' },
  mateIn2: { name: 'Mat en 2', text: "Ton coup, la réponse forcée de l'adversaire, puis le mat." },
} as const

export type Theme = keyof typeof THEMES

/** Format Lichess : le premier coup est celui de l'adversaire, les coups suivants alternent. */
export interface Puzzle {
  id: string
  fen: string
  moves: string
  rating: number
  theme: Theme
}

export const puzzles = raw as Puzzle[]

export const puzzlesOf = (theme?: Theme) => (theme ? puzzles.filter((p) => p.theme === theme) : puzzles)

export const solvedCount = (ps: Puzzle[], progress: Progress) =>
  ps.filter((p) => progress.puzzles[p.id]?.solved).length

/** D'abord les exercices ratés un autre jour, puis les nouveaux, du plus facile au plus dur. */
export function nextPuzzle(ps: Puzzle[], progress: Progress, today: Day): Puzzle | undefined {
  const seen = progress.puzzles
  return (
    ps.find((p) => seen[p.id] && !seen[p.id].solved && seen[p.id].last < today) ??
    ps.find((p) => !seen[p.id])
  )
}

interface Move {
  from: string
  to: string
  san: string
}

export interface Attempt {
  puzzle: Puzzle
  side: 'w' | 'b'
  solution: string[]
  /** Positions et coups réellement joués : fens[n] = position après n coups. */
  fens: string[]
  played: Move[]
  awaiting: 'me' | 'auto' | 'done'
  errors: number
  tries: number
  hint: 0 | 1 | 2
  hintCounted: boolean
  notice: string | null
}

const freshMove = { tries: 0, hint: 0 as const, hintCounted: false, notice: null }

export function startPuzzle(puzzle: Puzzle): Attempt {
  return {
    puzzle,
    side: puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w',
    solution: puzzle.moves.split(' '),
    fens: [puzzle.fen],
    played: [],
    awaiting: 'auto',
    errors: 0,
    ...freshMove,
  }
}

const label = (a: Attempt, san: string) => (a.side === 'b' ? `...${san}` : san)

function add(a: Attempt, from: string, to: string, awaiting: Attempt['awaiting']): Attempt {
  const chess = new Chess(a.fens.at(-1))
  const { san } = chess.move({ from, to, promotion: 'q' })
  return { ...a, fens: [...a.fens, chess.fen()], played: [...a.played, { from, to, san }], awaiting, ...freshMove }
}

/** L'adversaire joue son coup. */
export function opponentMoves(a: Attempt): Attempt {
  if (a.awaiting !== 'auto') return a
  const uci = a.solution[a.played.length]
  return add(a, uci.slice(0, 2), uci.slice(2, 4), 'me')
}

export const expectedMove = (a: Attempt) => {
  const uci = a.solution[a.played.length] ?? ''
  return { from: uci.slice(0, 2), to: uci.slice(2, 4) }
}

export function tryMove(a: Attempt, from: string, to: string): { attempt: Attempt; result: 'good' | 'wrong' | 'illegal' } {
  if (a.awaiting !== 'me') return { attempt: a, result: 'illegal' }
  const chess = new Chess(a.fens.at(-1))
  let san: string
  try {
    san = chess.move({ from, to, promotion: 'q' }).san
  } catch {
    return { attempt: a, result: 'illegal' }
  }
  const expected = expectedMove(a)
  // Plusieurs mats peuvent exister : tous sont acceptés.
  if (chess.isCheckmate() || (from === expected.from && to === expected.to)) {
    const over = chess.isCheckmate() || a.played.length + 1 === a.solution.length
    return { attempt: add(a, from, to, over ? 'done' : 'auto'), result: 'good' }
  }
  const tries = a.tries + 1
  const showPiece = tries >= 2
  return {
    attempt: {
      ...a,
      errors: a.errors + 1,
      tries,
      hint: showPiece && a.hint === 0 ? 1 : a.hint,
      notice: `${label(a, san)} n'est pas le coup. ${showPiece ? 'La pièce à jouer est entourée.' : 'Essaie encore.'}`,
    },
    result: 'wrong',
  }
}

export function puzzleHint(a: Attempt): Attempt {
  if (a.awaiting !== 'me' || a.hint === 2) return a
  return {
    ...a,
    errors: a.hintCounted ? a.errors : a.errors + 1,
    hintCounted: true,
    hint: a.hint === 0 ? 1 : 2,
    notice: null,
  }
}
