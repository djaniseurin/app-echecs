import { describe, expect, it } from 'vitest'
import { exportProgress, importProgress } from '../src/lib/backup'
import { emptyProgress, recordPuzzle, recordResult } from '../src/lib/progress'
import { lines } from '../src/lib/repertoire'

describe('Export et import', () => {
  it('redonnent exactement la même progression', () => {
    let p = emptyProgress()
    lines.forEach((l, i) => {
      p = recordResult(p, l.id, i % 5, `2026-03-${String((i % 9) + 1).padStart(2, '0')}`)
    })
    p = recordPuzzle(recordPuzzle(p, 'abcde', true, '2026-03-20'), 'fghij', false, '2026-03-21')
    expect(Object.keys(p.variants)).toHaveLength(lines.length)
    expect(importProgress(exportProgress(p))).toStrictEqual(p)
  })

  it('acceptent un fichier exporté avant l’onglet Tactique', () => {
    const { puzzles: _, stage: __, ...old } = recordResult(emptyProgress(), 'sic-dra', 0, '2026-03-01')
    const file = JSON.stringify({ app: 'ouvertures-echecs', version: 1, progress: old })
    expect(importProgress(file)).toStrictEqual({ ...old, puzzles: {}, stage: 0 })
  })

  it('fonctionnent avec une progression vide', () => {
    expect(importProgress(exportProgress(emptyProgress()))).toStrictEqual(emptyProgress())
  })

  it.each([
    ['du texte', 'bonjour'],
    ['un autre JSON', '{"a":1}'],
    ['null', 'null'],
    ['une liste', '[]'],
    ['un niveau impossible', exportProgress({ variants: { a: { level: 9, due: '2026-01-01', firstSeen: '2026-01-01', lastPlayed: '2026-01-01' } }, puzzles: {}, days: [], stage: 0 })],
    ['une date impossible', exportProgress({ variants: {}, puzzles: {}, days: ['2026-02-31'], stage: 0 })],
  ])('refusent %s', (_name, text) => {
    expect(() => importProgress(text)).toThrow(/Ce fichier/)
  })

  it('acceptent une ancienne sauvegarde qui contient des variantes supprimées (kid-pirc, kid-qid)', () => {
    const v = { level: 2, due: '2026-03-10', firstSeen: '2026-03-01', lastPlayed: '2026-03-08' }
    const old = { variants: { 'kid-pirc': v, 'kid-qid': v, 'kid-base': v }, puzzles: {}, days: ['2026-03-08'] }
    const file = JSON.stringify({ app: 'ouvertures-echecs', version: 2, progress: old })
    const imported = importProgress(file)
    expect(imported.variants['kid-pirc']).toEqual(v)
    expect(imported.variants['kid-qid']).toEqual(v)
    expect(importProgress(exportProgress(imported))).toStrictEqual(imported)
  })
})
