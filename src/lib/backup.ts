import { isDay } from './dates'
import { withStage } from './stage'
import { MAX_LEVEL, type Progress, type PuzzleProgress, type VariantProgress } from './progress'

const APP = 'ouvertures-echecs'
// Version 1 : sans exercices. Version 2 : sans stade du dragon. Toutes restent importables.
const VERSION = 3

export function exportProgress(progress: Progress, now: Date = new Date()): string {
  return JSON.stringify(
    { app: APP, version: VERSION, exportedAt: now.toISOString(), progress },
    null,
    2,
  )
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Relit un export. Lève une erreur lisible, sans rien importer, si le fichier est abîmé. */
export function importProgress(text: string): Progress {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("Ce fichier n'est pas un fichier JSON lisible.")
  }
  if (!isObject(data) || data.app !== APP) {
    throw new Error("Ce fichier ne vient pas de cette application.")
  }
  if (![1, 2, VERSION].includes(data.version as number)) {
    throw new Error("Ce fichier vient d'une autre version de l'application.")
  }
  const damaged = new Error('Ce fichier est abîmé : la progression est illisible.')
  if (!isObject(data.progress)) throw damaged
  const { variants, days } = data.progress
  const puzzles = data.version === 1 ? {} : data.progress.puzzles
  const stage = data.version === VERSION ? data.progress.stage : 0
  if (!Number.isInteger(stage) || (stage as number) < 0 || (stage as number) > 4) throw damaged
  if (!isObject(variants) || !isObject(puzzles) || !Array.isArray(days) || !days.every(isDay)) throw damaged

  const entries = Object.entries(variants).map(([id, v]): [string, VariantProgress] => {
    if (
      !isObject(v) ||
      !Number.isInteger(v.level) ||
      (v.level as number) < 0 ||
      (v.level as number) > MAX_LEVEL ||
      !isDay(v.due) ||
      !isDay(v.firstSeen) ||
      !isDay(v.lastPlayed)
    ) {
      throw damaged
    }
    return [
      id,
      { level: v.level as number, due: v.due, firstSeen: v.firstSeen, lastPlayed: v.lastPlayed },
    ]
  })
  const puzzleEntries = Object.entries(puzzles).map(([id, v]): [string, PuzzleProgress] => {
    if (!isObject(v) || typeof v.solved !== 'boolean' || !isDay(v.last)) throw damaged
    return [id, { solved: v.solved, last: v.last }]
  })
  return withStage({
    stage: stage as number,
    variants: Object.fromEntries(entries),
    puzzles: Object.fromEntries(puzzleEntries),
    days: [...new Set(days)].sort(),
  })
}
