import { addDays, type Day } from './dates'
import { TRAPS, groupRank, openings, type Line, type Opening } from './repertoire'

export interface VariantProgress {
  level: number
  due: Day
  firstSeen: Day
  lastPlayed: Day
}

export interface PuzzleProgress {
  /** Réussi au moins une fois sans erreur ni indice. */
  solved: boolean
  last: Day
}

export interface Progress {
  variants: Record<string, VariantProgress>
  puzzles: Record<string, PuzzleProgress>
  /** Plus haut stade atteint par le dragon, de 0 (œuf) à 4 (adulte). */
  stage: number
  /** Jours où au moins une variante ou un exercice a été terminé, du plus ancien au plus récent. */
  days: Day[]
}

export const MAX_LEVEL = 5
export const MASTERED_LEVEL = 3
/** Délai en jours avant la révision suivante, selon le niveau atteint. */
const DELAYS = [1, 1, 3, 7, 14, 30]

export const emptyProgress = (): Progress => ({ variants: {}, puzzles: {}, days: [], stage: 0 })

export function nextProgress(
  prev: VariantProgress | undefined,
  errors: number,
  today: Day,
): VariantProgress {
  const level = prev?.level ?? 0
  const firstSeen = prev?.firstSeen ?? today
  const tomorrow = addDays(today, 1)

  if (errors >= 3) {
    return { level: Math.max(0, level - 1), due: tomorrow, firstSeen, lastPlayed: today }
  }
  if (errors > 0) return { level, due: tomorrow, firstSeen, lastPlayed: today }

  // Sans faute mais avant la date prévue : ni le niveau ni la date ne bougent.
  if (prev && prev.due > today) return { ...prev, lastPlayed: today }

  const up = Math.min(MAX_LEVEL, level + 1)
  return { level: up, due: addDays(today, DELAYS[up]), firstSeen, lastPlayed: today }
}

export function recordResult(progress: Progress, id: string, errors: number, today: Day): Progress {
  return {
    ...progress,
    variants: { ...progress.variants, [id]: nextProgress(progress.variants[id], errors, today) },
    days: withDay(progress.days, today),
  }
}

export function recordPuzzle(progress: Progress, id: string, clean: boolean, today: Day): Progress {
  const solved = clean || (progress.puzzles[id]?.solved ?? false)
  return {
    ...progress,
    puzzles: { ...progress.puzzles, [id]: { solved, last: today } },
    days: withDay(progress.days, today),
  }
}

const withDay = (days: Day[], today: Day) => (days.includes(today) ? days : [...days, today].sort())

export interface ReviewItem {
  line: Line
  isNew: boolean
}

export interface ReviewOptions {
  /** Ouvertures cochées dans les réglages : les nouvelles variantes viennent d'elles. */
  openings: Opening[]
  /** Nombre de nouvelles variantes par jour. */
  newPerDay: number
}

export const DEFAULT_REVIEW: ReviewOptions = { openings: ['sicilian', 'kings-indian'], newPerDay: 2 }

/**
 * Les variantes dues de toutes les ouvertures déjà commencées, puis les nouvelles du jour.
 * Les nouvelles viennent des ouvertures cochées, une ouverture après l'autre (dans l'ordre de
 * ouvertures.json), groupe par groupe en commençant par « À apprendre en premier ».
 * Les alternatives ne sont jamais proposées.
 */
export function reviewQueue(all: Line[], progress: Progress, today: Day, options: ReviewOptions = DEFAULT_REVIEW): ReviewItem[] {
  const main = all.filter((l) => !l.alternative)
  const queue = main
    .filter((l) => progress.variants[l.id] && progress.variants[l.id].due <= today)
    .map((line) => ({ line, isNew: false }))
  const startedToday = main.filter((l) => progress.variants[l.id]?.firstSeen === today).length
  const order = openings.map((o) => o.id).filter((id) => options.openings.includes(id))
  const fresh = order.flatMap((opening) =>
    main
      .filter((l) => l.opening === opening && !progress.variants[l.id])
      .map((l, i) => ({ l, i }))
      .sort((a, b) => groupRank(a.l.group) - groupRank(b.l.group) || a.i - b.i)
      .map(({ l }) => l),
  )
  for (const line of fresh.slice(0, Math.max(0, options.newPerDay - startedToday))) queue.push({ line, isNew: true })
  return queue
}

export function masteredCount(ls: Line[], progress: Progress): { mastered: number; total: number } {
  const main = ls.filter((l) => !l.alternative)
  const mastered = main.filter((l) => (progress.variants[l.id]?.level ?? 0) >= MASTERED_LEVEL)
  return { mastered: mastered.length, total: main.length }
}

/** La série reste affichée tant que la journée en cours n'est pas finie. */
export function streak(days: Day[], today: Day): number {
  const set = new Set(days)
  let day = set.has(today) ? today : addDays(today, -1)
  let count = 0
  while (set.has(day)) {
    count++
    day = addDays(day, -1)
  }
  return count
}

/** Tirage au hasard : plus le niveau est bas, plus la variante a de chances de sortir. */
export function pickSurprise(
  ls: Line[],
  progress: Progress,
  previousId?: string,
  random: () => number = Math.random,
): Line {
  // Ni les alternatives ni les pièges.
  const main = ls.filter((l) => !l.alternative && l.group !== TRAPS)
  const others = main.filter((l) => l.id !== previousId)
  const pool = others.length ? others : main
  const weight = (l: Line) => MAX_LEVEL + 1 - (progress.variants[l.id]?.level ?? 0)
  let r = random() * pool.reduce((sum, l) => sum + weight(l), 0)
  for (const l of pool) {
    r -= weight(l)
    if (r < 0) return l
  }
  return pool[pool.length - 1]
}
