import { describe, expect, it } from 'vitest'
import { getLine, lines } from '../src/lib/repertoire'
import { advance, askHint, playMine, startTraining, type Training } from '../src/lib/training'

const start = (id: string) => advance(startTraining(getLine(id)!))
const good = (t: Training) => {
  const p = t.line.plies[t.ply]
  const r = playMine(t, p.from, p.to)
  expect(r.result).toBe('good')
  return r.training
}
/** Joue les bons coups jusqu'à devoir trouver ton coup n° `index` (demi-coups). */
const goTo = (id: string, index: number) => {
  let t = start(id)
  while (t.ply < index) t = advance(good(t))
  return t
}

describe('Entraînement', () => {
  it.each(lines.map((l) => [l.name, l.id] as const))('%s se joue en entier sans faute', (_n, id) => {
    let t = start(id)
    while (t.phase !== 'done') t = advance(good(t))
    expect(t.errors).toBe(0)
    expect(t.ply).toBe(t.line.plies.length)
  })

  it('compte les erreurs, puis montre la pièce après deux erreurs', () => {
    let t = start('sic-dra')
    t = playMine(t, 'h7', 'h5').training
    expect(t).toMatchObject({ errors: 1, hint: 0, ply: 1, awaiting: 'me' })
    t = playMine(t, 'a7', 'a6').training
    expect(t).toMatchObject({ errors: 2, hint: 1, missed: [1] })
  })

  it('ignore les coups illégaux', () => {
    const r = playMine(start('sic-dra'), 'e8', 'e4')
    expect(r.result).toBe('illegal')
    expect(r.training.errors).toBe(0)
  })

  it('un indice compte une erreur : la pièce, puis la case', () => {
    let t = askHint(start('sic-dra'))
    expect(t).toMatchObject({ errors: 1, hint: 1, missed: [1] })
    t = askHint(t)
    expect(t).toMatchObject({ errors: 1, hint: 2 })
    expect(askHint(t)).toBe(t)
  })

  it('le coup d’une autre variante ne compte pas comme une erreur', () => {
    const { training, result } = playMine(goTo('sic-dra', 9), 'a7', 'a6')
    expect(result).toBe('other')
    expect(training.errors).toBe(0)
    expect(training.notice?.text).toBe('Ce coup mène à la Najdorf Variation. Ton répertoire joue ...g6.')
  })

  it('cherche aussi dans les autres ouvertures', () => {
    const { training, result } = playMine(start('sic-dra'), 'e7', 'e5')
    expect(result).toBe('other')
    expect(training.notice?.text).toBe(
      "Ce coup est celui d'une autre de tes ouvertures, la 1...e5 (Open Games). Ton répertoire joue ...c5.",
    )
  })

  it('depuis une alternative, signale le coup du répertoire principal', () => {
    const { training, result } = playMine(goTo('sic-naj', 9), 'g7', 'g6')
    expect(result).toBe('other')
    expect(training.notice?.text).toBe(
      'Ce coup est celui de ton répertoire principal (Sicilian Defense). La variante que tu travailles joue ...a6.',
    )
  })

  it('fait rejouer uniquement les coups ratés, sans recompter d’erreur', () => {
    let t = start('sic-dra')
    t = good(playMine(t, 'h7', 'h5').training)
    t = advance(t)
    t = advance(good(t))
    t = good(askHint(t))
    while (t.phase === 'main') t = t.awaiting === 'auto' ? advance(t) : good(t)
    expect(t).toMatchObject({ phase: 'replay', errors: 2, missed: [1, 5], ply: 1 })
    t = playMine(t, 'a7', 'a6').training
    expect(t.errors).toBe(2)
    t = advance(good(t))
    expect(t.ply).toBe(5)
    t = advance(good(t))
    expect(t.phase).toBe('done')
  })

  describe('avec les blancs', () => {
    const white = lines.filter((l) => l.side === 'w')

    it('existe dans les données', () => {
      expect(white.length).toBeGreaterThan(0)
      expect(new Set(white.map((l) => l.opening))).toEqual(new Set(['ruy-lopez', 'queens-gambit']))
    })

    it('tu joues le premier coup, puis l’application joue les noirs', () => {
      const line = white[0]
      let t = startTraining(line)
      expect(t).toMatchObject({ awaiting: 'me', ply: 0 })
      expect(advance(t)).toBe(t)
      const first = line.plies[0]
      const r = playMine(t, first.from, first.to)
      expect(r.result).toBe('good')
      t = r.training
      expect(t).toMatchObject({ awaiting: 'auto', ply: 1 })
      t = advance(t)
      expect(t).toMatchObject({ awaiting: 'me', ply: 2 })
    })

    it('un coup noir n’est jamais accepté à ta place', () => {
      const line = white[0]
      const t = advance(good(startTraining(line)))
      const black = line.plies[1]
      expect(playMine(t, black.from, black.to).result).toBe('illegal')
    })

    it('une erreur au premier coup est comptée et rejouée à la fin', () => {
      let t = startTraining(white[0])
      t = playMine(t, 'h2', 'h4').training
      expect(t).toMatchObject({ errors: 1, missed: [0] })
      while (t.phase === 'main') t = t.awaiting === 'auto' ? advance(t) : good(t)
      expect(t).toMatchObject({ phase: 'replay', ply: 0, awaiting: 'me' })
      t = advance(good(t))
      expect(t.phase).toBe('done')
    })

    it.each(white.map((l) => [l.name, l.id] as const))('%s se joue en entier sans faute', (_n, id) => {
      let t = startTraining(getLine(id)!)
      let mine = 0
      while (t.phase !== 'done') {
        if (t.awaiting === 'me') {
          expect(t.ply % 2).toBe(0)
          mine++
          t = good(t)
        } else t = advance(t)
      }
      expect(t.errors).toBe(0)
      expect(mine).toBe(Math.ceil(t.line.plies.length / 2))
    })
  })
})
