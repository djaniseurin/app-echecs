import { describe, expect, it } from 'vitest'
import { getLine, lines } from '../src/lib/repertoire'
import { advance, askHint, playBlack, startTraining, type Training } from '../src/lib/training'

const start = (id: string) => advance(startTraining(getLine(id)!))
const good = (t: Training) => {
  const p = t.line.plies[t.ply]
  const r = playBlack(t, p.from, p.to)
  expect(r.result).toBe('good')
  return r.training
}
/** Joue les bons coups jusqu'à devoir trouver le coup noir n° `index`. */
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
    t = playBlack(t, 'e7', 'e5').training
    expect(t).toMatchObject({ errors: 1, hint: 0, ply: 1, awaiting: 'black' })
    t = playBlack(t, 'a7', 'a6').training
    expect(t).toMatchObject({ errors: 2, hint: 1, missed: [1] })
  })

  it('ignore les coups illégaux', () => {
    const r = playBlack(start('sic-dra'), 'e8', 'e4')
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
    const { training, result } = playBlack(goTo('sic-dra', 9), 'a7', 'a6')
    expect(result).toBe('other')
    expect(training.errors).toBe(0)
    expect(training.notice?.text).toBe('Ce coup mène à la Najdorf Variation. Ton répertoire joue ...g6.')
  })

  it('cherche aussi dans l’autre ouverture', () => {
    const { training } = playBlack(start('sic-dra'), 'd7', 'd6')
    expect(training.notice?.text).toBe('Ce coup mène à la Pirc Defense. Ton répertoire joue ...c5.')
  })

  it('depuis une alternative, signale le coup du répertoire principal', () => {
    const { training, result } = playBlack(goTo('sic-naj', 9), 'g7', 'g6')
    expect(result).toBe('other')
    expect(training.notice?.text).toBe(
      'Ce coup est celui de ton répertoire principal (Sicilian Defense). La variante que tu travailles joue ...a6.',
    )
  })

  it('fait rejouer uniquement les coups ratés, sans recompter d’erreur', () => {
    let t = start('sic-dra')
    t = good(playBlack(t, 'e7', 'e5').training)
    t = advance(t)
    t = advance(good(t))
    t = good(askHint(t))
    while (t.phase === 'main') t = t.awaiting === 'auto' ? advance(t) : good(t)
    expect(t).toMatchObject({ phase: 'replay', errors: 2, missed: [1, 5], ply: 1 })
    t = playBlack(t, 'a7', 'a6').training
    expect(t.errors).toBe(2)
    t = advance(good(t))
    expect(t.ply).toBe(5)
    t = advance(good(t))
    expect(t.phase).toBe('done')
  })
})
