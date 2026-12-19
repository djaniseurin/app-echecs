import { MASTERED_LEVEL, type Progress } from './progress'
import { lines } from './repertoire'

/** Stades du dragon Najdorf et nombre de variantes maîtrisées (hors alternatives) pour les atteindre. */
export const STAGES = [
  { id: 'oeuf', at: 0, name: 'Œuf de dragon' },
  { id: 'eclosion', at: 1, name: 'Dragon qui éclot' },
  { id: 'bebe', at: 5, name: 'Bébé dragon' },
  { id: 'jeune', at: 15, name: 'Jeune dragon' },
  { id: 'adulte', at: 30, name: 'Dragon adulte' },
] as const

export const masteredTotal = (p: Progress) =>
  lines.filter((l) => !l.alternative && (p.variants[l.id]?.level ?? 0) >= MASTERED_LEVEL).length

export function stageFor(mastered: number): number {
  return STAGES.reduce((stage, s, i) => (mastered >= s.at ? i : stage), 0)
}

/** Le stade ne redescend jamais : on garde le plus haut atteint. */
export const withStage = (p: Progress): Progress => ({
  ...p,
  stage: Math.max(p.stage ?? 0, stageFor(masteredTotal(p))),
})

const ORDINALS: Record<number, string> = { 1: 'première', 5: 'cinquième', 15: 'quinzième', 30: 'trentième' }
export const ordinal = (n: number) => ORDINALS[n] ?? `${n}e`
