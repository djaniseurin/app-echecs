import { useSyncExternalStore } from 'react'
import * as db from './db'
import { toDay } from './dates'
import { DEFAULT_REVIEW, emptyProgress, recordResult, type Progress, type VariantProgress } from './progress'
import { withStage } from './stage'

export interface Settings {
  theme: 'auto' | 'light' | 'dark'
  sound: boolean
  vibrate: boolean
  /** Ouvertures d'où viennent les nouvelles variantes. */
  openings: string[]
  /** Nouvelles variantes par jour, de 1 à 5. */
  newPerDay: number
  /** Vrai une fois l'écran de premier lancement passé. */
  onboarded: boolean
}

interface State {
  ready: boolean
  progress: Progress
  settings: Settings
  /** Vrai si le navigateur refuse d'enregistrer la progression. */
  saveFailed: boolean
  /** Présent quand une nouvelle version est téléchargée et attend l'accord de l'utilisateur. */
  applyUpdate?: () => void
}

const DEFAULT_SETTINGS: Settings = { theme: 'auto', sound: true, vibrate: true, onboarded: false, openings: [...DEFAULT_REVIEW.openings], newPerDay: DEFAULT_REVIEW.newPerDay }

let state: State = {
  ready: false,
  progress: emptyProgress(),
  settings: DEFAULT_SETTINGS,
  saveFailed: false,
}
const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const getState = () => state

export function useStore(): State {
  return useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, getState)
}

export async function load() {
  try {
    const [progress, settings] = await Promise.all([
      db.read<Progress>('progression'),
      db.read<Settings>('reglages'),
    ])
    set({
      progress: complete(progress),
      settings: { ...DEFAULT_SETTINGS, ...settings },
    })
  } catch {
    set({ saveFailed: true })
  }
  set({ ready: true })
  navigator.storage?.persist?.().catch(() => {})
}

/** Les anciennes progressions n'ont ni exercices ni stade : on les complète. */
const complete = (p?: Partial<Progress>): Progress => withStage({ ...emptyProgress(), ...p })

export async function changeProgress(change: (p: Progress) => Progress) {
  set({ progress: change(state.progress) })
  try {
    set({ progress: await db.update<Progress>('progression', emptyProgress(), (p) => change(complete(p))), saveFailed: false })
  } catch {
    set({ saveFailed: true })
  }
}

export async function changeSettings(patch: Partial<Settings>) {
  set({ settings: { ...state.settings, ...patch } })
  try {
    await db.update('reglages', DEFAULT_SETTINGS, (s) => ({ ...s, ...patch }))
  } catch {
    set({ saveFailed: true })
  }
}

/** Enregistre une variante terminée. Renvoie l'état avant et après, pour l'afficher. */
export function saveResult(id: string, errors: number) {
  const today = toDay()
  const before: VariantProgress | undefined = state.progress.variants[id]
  const stageBefore = state.progress.stage
  void changeProgress((p) => withStage(recordResult(p, id, errors, today)))
  return { before, after: state.progress.variants[id], today, stageBefore, stageAfter: state.progress.stage }
}

export const setUpdate = (applyUpdate: () => void) => set({ applyUpdate })

/** Réglages de la file de révision, à passer à reviewQueue. */
export const reviewOptions = (settings: Settings = state.settings) => ({ openings: settings.openings, newPerDay: settings.newPerDay })
