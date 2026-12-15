import { isDay } from './dates'
import { MAX_LEVEL, type Progress, type VariantProgress } from './progress'

const APP = 'ouvertures-echecs'
const VERSION = 1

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
  if (data.version !== VERSION) {
    throw new Error("Ce fichier vient d'une autre version de l'application.")
  }
  const damaged = new Error('Ce fichier est abîmé : la progression est illisible.')
  if (!isObject(data.progress)) throw damaged
  const { variants, days } = data.progress
  if (!isObject(variants) || !Array.isArray(days) || !days.every(isDay)) throw damaged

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
  return { variants: Object.fromEntries(entries), days: [...new Set(days)].sort() }
}
