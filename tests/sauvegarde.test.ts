import { describe, expect, it } from 'vitest'
import { exportProgress, importProgress } from '../src/lib/backup'
import { emptyProgress, recordResult } from '../src/lib/progress'
import { lines } from '../src/lib/repertoire'

describe('Export et import', () => {
  it('redonnent exactement la même progression', () => {
    let p = emptyProgress()
    lines.forEach((l, i) => {
      p = recordResult(p, l.id, i % 5, `2026-03-${String((i % 9) + 1).padStart(2, '0')}`)
    })
    expect(Object.keys(p.variants)).toHaveLength(lines.length)
    expect(importProgress(exportProgress(p))).toStrictEqual(p)
  })

  it('fonctionnent avec une progression vide', () => {
    expect(importProgress(exportProgress(emptyProgress()))).toStrictEqual(emptyProgress())
  })

  it.each([
    ['du texte', 'bonjour'],
    ['un autre JSON', '{"a":1}'],
    ['null', 'null'],
    ['une liste', '[]'],
    ['un niveau impossible', exportProgress({ variants: { a: { level: 9, due: '2026-01-01', firstSeen: '2026-01-01', lastPlayed: '2026-01-01' } }, days: [] })],
    ['une date impossible', exportProgress({ variants: {}, days: ['2026-02-31'] })],
  ])('refusent %s', (_name, text) => {
    expect(() => importProgress(text)).toThrow(/Ce fichier/)
  })
})
