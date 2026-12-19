import { describe, expect, it } from 'vitest'
import { exportProgress, importProgress } from '../src/lib/backup'
import { emptyProgress, type Progress } from '../src/lib/progress'
import { lines } from '../src/lib/repertoire'
import { STAGES, masteredTotal, stageFor, withStage } from '../src/lib/stage'

const main = lines.filter((l) => !l.alternative)
const withLevels = (n: number, level: number, base = emptyProgress()): Progress => ({
  ...base,
  variants: Object.fromEntries(
    main.slice(0, n).map((l) => [l.id, { level, due: '2026-03-10', firstSeen: '2026-03-01', lastPlayed: '2026-03-01' }]),
  ),
})

describe('Stades du dragon', () => {
  it('suivent le nombre de variantes maîtrisées : 1, 5, 15, 30', () => {
    expect([0, 1, 4, 5, 14, 15, 29, 30, 60].map(stageFor)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
    expect(STAGES.map((s) => s.id)).toEqual(['oeuf', 'eclosion', 'bebe', 'jeune', 'adulte'])
  })

  it('ne comptent pas les alternatives', () => {
    const alternatives = lines.filter((l) => l.alternative)
    const p: Progress = {
      ...emptyProgress(),
      variants: Object.fromEntries(alternatives.map((l) => [l.id, { level: 5, due: '2026-03-10', firstSeen: '2026-03-01', lastPlayed: '2026-03-01' }])),
    }
    expect(masteredTotal(p)).toBe(0)
    expect(withStage(p).stage).toBe(0)
  })

  it('ne redescendent jamais, même si une variante perd son niveau', () => {
    const grown = withStage(withLevels(5, 3))
    expect(grown.stage).toBe(2)
    expect(withStage(withLevels(5, 2, grown)).stage).toBe(2)
  })

  it('sont gardés dans la sauvegarde', () => {
    const p = withStage(withLevels(15, 3))
    expect(p.stage).toBe(3)
    expect(importProgress(exportProgress(p))).toStrictEqual(p)
  })

  it('sont recalculés pour une sauvegarde de version 2, qui n’en avait pas', () => {
    const { stage: _, ...old } = withLevels(5, 3)
    const file = JSON.stringify({ app: 'ouvertures-echecs', version: 2, progress: old })
    expect(importProgress(file).stage).toBe(2)
  })

  it('refusent un stade impossible', () => {
    const text = exportProgress({ ...emptyProgress(), stage: 7 })
    expect(() => importProgress(text)).toThrow(/Ce fichier/)
  })
})
