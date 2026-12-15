import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { emptyProgress, recordPuzzle } from '../src/lib/progress'
import {
  THEMES, expectedMove, nextPuzzle, opponentMoves, puzzleHint, puzzles, puzzlesOf, startPuzzle, tryMove, type Attempt,
} from '../src/lib/puzzles'

const T = '2026-03-10'
const good = (a: Attempt) => {
  const { from, to } = expectedMove(a)
  const r = tryMove(a, from, to)
  expect(r.result).toBe('good')
  return r.attempt
}

describe('Exercices', () => {
  it('il y en a 1 000, uniques, de 400 à 1 000 Elo, 200 par thème, triés', () => {
    expect(puzzles).toHaveLength(1000)
    expect(new Set(puzzles.map((p) => p.id)).size).toBe(1000)
    expect(puzzles.every((p) => p.rating >= 400 && p.rating <= 1000)).toBe(true)
    for (const t of Object.keys(THEMES)) expect(puzzlesOf(t as keyof typeof THEMES)).toHaveLength(200)
    expect(puzzles.map((p) => p.rating)).toEqual(puzzles.map((p) => p.rating).sort((a, b) => a - b))
  })

  it('les 1 000 se résolvent en entier, et les mats sont des mats', () => {
    for (const p of puzzles) {
      let a = startPuzzle(p)
      let mine = 0
      while (a.awaiting !== 'done') {
        if (a.awaiting === 'auto') a = opponentMoves(a)
        else {
          a = good(a)
          mine++
        }
      }
      expect(a.errors).toBe(0)
      if (p.theme === 'mateIn1') expect(mine).toBe(1)
      if (p.theme === 'mateIn2') expect(mine).toBe(2)
      if (p.theme.startsWith('mate')) expect(new Chess(a.fens.at(-1)).isCheckmate()).toBe(true)
    }
  })

  it('accepte un autre mat que celui de la solution', () => {
    let found = 0
    for (const p of puzzlesOf('mateIn1')) {
      const a = opponentMoves(startPuzzle(p))
      const expected = expectedMove(a)
      const chess = new Chess(a.fens.at(-1))
      const other = chess.moves({ verbose: true }).find(
        (m) => m.san.endsWith('#') && (m.from !== expected.from || m.to !== expected.to) && (!m.promotion || m.promotion === 'q'),
      )
      if (!other) continue
      found++
      expect(tryMove(a, other.from, other.to)).toMatchObject({ result: 'good', attempt: { awaiting: 'done', errors: 0 } })
    }
    expect(found).toBeGreaterThan(0)
  })

  it('compte les erreurs, montre la pièce après deux, et l’indice une seule fois', () => {
    const a = opponentMoves(startPuzzle(puzzlesOf('fork')[0]))
    const e = expectedMove(a)
    const wrong = new Chess(a.fens.at(-1)).moves({ verbose: true }).filter((m) => m.from !== e.from && !m.san.endsWith('#'))
    const one = tryMove(a, wrong[0].from, wrong[0].to).attempt
    expect(one).toMatchObject({ errors: 1, hint: 0, awaiting: 'me' })
    expect(tryMove(one, wrong[1].from, wrong[1].to).attempt).toMatchObject({ errors: 2, hint: 1 })
    expect(puzzleHint(puzzleHint(a))).toMatchObject({ errors: 1, hint: 2 })
    expect(tryMove(a, 'a1', 'a1').result).toBe('illegal')
  })

  it('avance du plus facile au plus dur, et un exercice raté revient le lendemain', () => {
    const ps = puzzlesOf('pin')
    let p = emptyProgress()
    expect(nextPuzzle(ps, p, T)).toBe(ps[0])
    p = recordPuzzle(p, ps[0].id, false, T)
    expect(nextPuzzle(ps, p, T)).toBe(ps[1])
    expect(nextPuzzle(ps, p, '2026-03-11')).toBe(ps[0])
    p = recordPuzzle(p, ps[0].id, true, '2026-03-11')
    expect(nextPuzzle(ps, p, '2026-03-12')).toBe(ps[1])
    expect(p.days).toEqual([T, '2026-03-11'])
    expect(recordPuzzle(p, ps[0].id, false, '2026-03-12').puzzles[ps[0].id].solved).toBe(true)
  })
})
