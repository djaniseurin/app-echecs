import { describe, expect, it } from 'vitest'
import { lines } from '../src/lib/repertoire'
import { MASTERED_LEVEL } from '../src/lib/progress'
import { finishSound, moveSound, soundOf } from '../src/lib/sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('Sons', () => {
  it('un coup simple, le roque et la promotion font « move »', () => {
    for (const san of ['e4', 'Nf3', 'O-O', 'O-O-O', 'e8=Q', 'a1=N']) expect(moveSound(san)).toBe('move')
  })

  it('une prise fait « capture », y compris une promotion avec prise', () => {
    for (const san of ['exd5', 'Nxd4', 'Bxf7', 'bxa1=Q']) expect(moveSound(san)).toBe('capture')
  })

  it("un coup qui donne échec fait « check », même si c'est une prise", () => {
    for (const san of ['Qf3+', 'Bb5+', 'Nxf7+', 'Qxf7#', 'exd8=Q+']) expect(moveSound(san)).toBe('check')
  })

  it("le son se calcule depuis la position et les cases, comme sur l'échiquier", () => {
    expect(soundOf(START, 'e2', 'e4')).toBe('move')
    expect(soundOf('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4', 'd5')).toBe('capture')
    expect(soundOf('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1', 'h5')).toBe('move')
    expect(soundOf('rnbqkbnr/ppppp2p/8/5pp1/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', 'd1', 'h5')).toBe('check')
    expect(soundOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'g1')).toBe('move')
    expect(soundOf('8/P7/8/8/8/7k/8/K7 w - - 0 1', 'a7', 'a8')).toBe('move')
  })

  it('chaque coup du répertoire a un des trois sons de coup', () => {
    for (const line of lines) for (const p of line.plies) expect(['move', 'capture', 'check']).toContain(moveSound(p.san))
  })

  it('la réussite sonne pour une variante sans faute ou maîtrisée, sinon rien', () => {
    expect(finishSound(0, 1, MASTERED_LEVEL)).toBe('good')
    expect(finishSound(2, MASTERED_LEVEL, MASTERED_LEVEL)).toBe('good')
    expect(finishSound(1, MASTERED_LEVEL - 1, MASTERED_LEVEL)).toBeUndefined()
  })
})
